---
title: 乐谱中的印刷数字识别（一）：搭建数据集
description: 为了把AIAOMR中数字内容的模板匹配换成数字识别，我建立了研究仓、审核工作台，产出了一份乐谱印刷数字数据集；在审核中又发现要改写候选算法，反过来做了产品改进。
date: 2026-12-30
tags: [工程, 机器学习]
---

## 一、一切变迁皆从手指开始

AIAOMR 把乐谱图片转成 Guitar Pro / MusicXML。目前的运行链是纯 C++20，无神经网络。

乐谱中有很多印刷数字，例如 TAB 品数、印刷小节号等。它们目前靠模板匹配来读：字形先被归一化到 16×24 的画布，再与模板库比较相似度，最后用几何规则和阈值兜底。

这套做法在干净的谱面上很强，但它要求候选框中有完整的单字，并且字体、尺度与磨损没有越出模板库覆盖的范围。然而，小节号与多小节休止计数内都有大号字符；同一份谱面经过拍照或视频压缩后笔画粗细、对比度与边缘都会变化；此外，某一个谱面内不同职责的数字，它们的字形也不同。我不希望堆砌模板，也不愿意让泛化能力止步，所以我势必将这个模块换成机器学习算法。

我的计划大概是做一个小型数字识别模型：输入归一化后的字形 mask，输出 0–9 与 X（闷音）的 11 类。至于具体用什么要等做实验对比后才能得出结果。在训练中，TAB 与 非 TAB 的数字会被放在一起，不做区分，它们的 `source` 字段仅在评估时使用。

既然做实验了，就肯定得多提出一些问题：不同来源的字形差异有多大；统一池化训练是否比只训 TAB 更好；在低清、模糊、压缩与笔画变化下，模板、经典模型与 CNN 的差距如何；拒认线应该画在哪里；一个模型的收益是否值得它的标签与推理成本。再加上我还想在 OMR 的其他流程上也多做一些研究，就快速建立了仓库 `AIAOMR-research` 。之后我就让 AI 查阅各种论文，拟定了一个计划。

计划里写死了 9 个模型（B0 模板 / 原型、LR、Linear SVM、RBF SVM、kNN、决策树、RF、HistGBDT、MLP）加单列的 CNN；按 unit 划分 train / holdout，留出 P 单元并把 V 整体作为外部测试；另有 C0–C4 获取链条件（低清、压缩、模糊 / 低对比、谱线 / 笔画变化）、Domain AUC（域判别器区分 tab 与 non-tab 的 AUC）、自然池化与组平衡加权的对照、按 unit 的 cluster bootstrap，以及拒认 / 校准与 label–latency Pareto。

当然，国产 flash LLM 的写作能力什么样无需赘述，上面的报菜名就是它生成的。我决定保留一点特色，反正这篇文章的严肃性并不会因为 meta 和反讽下降到我无法接受的地步。

建立数据集是第一步，在建立数据集的过程中，我发现了一些值得记录的东西，就先写了这篇。

## 二、你此刻追踪的是什么？

动手洗数据之前，我先去查有没有现成可用的数据集或权重。

离问题最近的是 Pacha 在 WoRMS 2021 的短文 *The Challenge of Reconstructing Digits in Music Scores*<sup class="fn-ref">1</sup>：它指出，乐谱里的数字不仅受图像获取条件影响，还高度依赖上下文——同一个“3”既可能是指法，也可能改变节奏；仅靠图像分类不足以解决数字重建的全部问题。文章分析了问题，但没有发布可直接使用的数据集或权重。

Audiveris 的 issue #1008 与 PR #1081 是另一个侧面的证据：多小节休止的“41”被读成“4”，修复涉及多位数计数与相邻字形的重分类<sup class="fn-ref">2</sup>。这类错误不在“把单个字形分对”，而在候选切分与 token 组装；它提醒我，数字任务的边界一直延伸到候选生成。

OMR 的综述（Rebelo 等<sup class="fn-ref">3</sup>；Shatri 与 Fazekas<sup class="fn-ref">4</sup>）覆盖整页识别、谱表 / 符号定位与序列建模，数字通常只作为附带的符号类别出现，而不是独立的评测对象。

通用数字识别里也有大量可借的方法。先切分再识别的路线讨论过粘连数字分割（Casey 与 Lecolinet<sup class="fn-ref">5</sup>；Pal 等<sup class="fn-ref">6</sup>），Hochuli 等<sup class="fn-ref">7</sup> 系统比较了手写数字串的端到端方法，Shi 等<sup class="fn-ref">8</sup> 的 CRNN 则把整串交给 CTC。它们的训练域是手写数字串或自然场景文字；乐谱印刷数字的字形、获取退化，以及“数字 / 闷音 X / 拍号 / 非数字符号”的边界都不同。公开的通用数字集（如 Chars74K EnglishFnt、TMNIST，或字体渲染集）可以作补充或外部验证，但无法代替一份来自真实乐谱、带候选分布与困难负样本的评测集。

结论很直接：没有现成的东西可以直接用，得自己造。既然要给真实运行链做数据，候选就应该从产品的同一条路径里来，而不是再写一套切字脚本。

## 三、谁使眼睛昏花？

候选直接来自产品仓的只读导出开关 `--dump-training-glyphs <dir>`。它不改变运行结果，只把分类器真正看到的单字候选原样写出：原始分辨率的二值 mask、页面 bbox、坐标系、来源与页码 / 系统号；`schema_version=2` 还附一张灰度上下文裁片，只给人工复核看，不进模型。导出不携带 truth、标签、预测值或置信度。这样我可以只靠谱面跑满全部 36 个正式 P/V 单元，不必先等哪些单元有 truth。

坚持这条路径有三个原因。第一，模型上线后看到的就是这些候选；如果训练时候选更干净、更完整，指标就不可比。第二，研究仓不重写弦带、号带、连通域与切分逻辑；它们都在产品层内，避免训练与部署漂移。第三，候选导出独立于 truth——没有 truth 的单元也能先产出候选，之后再用人工标签覆盖。我不希望数据集的“干净”来自另一套切字脚本。

第一次全量提取，36 个单元跑完，得到 **59,578** 条未标候选：

| 细源 `source` | 取法 | 首次提取 |
| --- | --- | ---: |
| `tab` | 进入分类管线的非括号单字候选（含难例与细体 `x`） | 20,803 |
| `printed_measure` | `number_tokens` 的单字框（小节号所在的号带，含未读出） | 11,660 |
| `repeat_ending` | 谱表上方小文字带（反复次数、房号等） | 1,702 |
| `multi_rest_count` | 多小节休止粗条门内的宽候选 | 205 |
| `tuplet` | 谱线附近宽邻域粗捞（当时还包含五线内腔） | 25,201 |
| `tempo` | `TempoText`（bpm > 0）区域连通域 | 7 |
| 合计 | | **59,578** |

`source_group` 只分 `tab` 与 `non_tab` 两组：`tab` 源单独一组，其余五个细源都归 `non_tab`。它只用于分层统计与加权对照，和细 `source` 一样不作模型输入。主训练打算把两组数字放在一起；评估时再按来源分层看。

各细源的边界也不一样。`printed_measure` 取的是号带里实际切出的单字字形，逻辑 `printed` 整数——例如“这一小节是第 65 小节”——从来不是样本。`multi_rest_count` 的粗条门优先于通用号带，避免计数数字被吸走。`repeat_ending` 与 `tuplet` 从设计上就是宽邻域“粗捞”：前者的文字带里有大量字母、符干与竖线，后者没有专门的三连音数字检测器（产品运行链里也没有），碎片多是预期内的。它们要不要进训练，不由来源名字决定，而由后续人工标签决定。

清单的每一行是一个候选。下面是 TAB 候选的节选（省略了哈希与 provenance）：

```json
{
  "candidate_id": "P/bass/aitsura_zenin_dousoukai:c2:g0",
  "export_id": "c2_g0",
  "unit_key": "P/bass/aitsura_zenin_dousoukai",
  "source": "tab",
  "source_group": "tab",
  "page": 0,
  "system": 2,
  "cell_index": 2,
  "bbox": [623, 68, 645, 101],
  "width": 22,
  "height": 33,
  "coord_space": "tab_input",
  "mask_path": "raw/P/bass/aitsura_zenin_dousoukai/export/glyphs/c2_g0.png",
  "context_path": "raw/P/bass/aitsura_zenin_dousoukai/export/contexts/c2_g0.png",
  "context_bbox": [528, 2, 740, 167],
  "export_schema_version": 2
}
```

另有 `mask_sha256`、`context_sha256`、`context_width`、`context_height`、`product_commit`、`product_exe_sha256`、`config_sha256` 等字段。`candidate_id` 不是重提取安全的；标签必须和 manifest 哈希、产品 commit、exe 哈希、schema 版本绑定，这一点在审阅台里是强制的。

候选的原始 mask、上下文裁片与原始导出留在本地 `build/`，不进 git；进入仓库的是清单（bbox、坐标系、哈希与 provenance）、标签、排除清单、schema 与脚本。发布时怎么切分，后面再说。

此时我手上有 **59,578** 条未标候选。下一步不是训练，而是把它们放到审核台上。

## 四、究竟那是什么人？

带着 59,578 条候选，我搭了审核工作台。最大的困难不是“字形分类器分不准”，而是判定本身需要上下文：一个“0”可能是数字，也可能是英文单词里的 o；一个叉形可能是 TAB 的闷音 X，也可能是“4x”反复记号的一部分；被号带切断的半截 8、粘在一起的 64，单看字形都像又都不像。只看字形分类器会犯的错，有一部分在候选阶段就决定了。

标签空间不能只有 11 类。`0–9` 加 `X` 是正类，其中 `X` 是真实的正类，不能塞进 `other`；拍号则走独立的 `timesig_digits` 路径，4、3、6 这些拍号数字是真数字，标成 `other` 只会教模型拒认真数字。

剩下的候选需要几个出口。`other` 收形状完整、确定不是数字或 X 的符号（升号、字母、竖线等）；它不能整池当负样本，因为里面混着 O 形字母与边界样本，训练前还要再筛。`digit_fragment`（数字残片）收被截断、缺笔、只剩一部分的数字字形；它不进主训练与主指标，也不进 `other` 负样本。`excluded_nondigit` 是“不是标签，也不进负样本”的第三条路：英文单词里的 o、五线内采样的碎片，以及一部分按位置规则剔除的项。这里不再保留 `uncertain` 分区：所有候选最终都要落到确定归类。

审核台把标注做成了两层：文件夹即标签，本地网页负责批量复核。每个候选是一张放大的白底黑字预览 PNG，文件在哪个目录就是哪个标签：`0`–`9`、`X`、`other`、`digit_fragment`；另有 `excluded_nondigit` 排除区。移动文件、拖拽或网页按钮都产生同一种状态；`sync` 扫描目录并写标签快照。审阅者不能复制，也不能自行删除；不要的候选放进 `deferred` 或排除目录，由我统一清理。同一候选出现两份、文件缺失或别处冒出一个未知 PNG，都会直接报错，不写快照。这样“标签”只有一个事实源，不依赖某个数据库或某个人记忆。

矩阵页把尚未确认的候选按初始标签建议分组，每批 28 列 × 12 行，共 336 个。初始建议来自已确认标签的 16×24 Hamming kNN，只写 `suggestions.jsonl`，不是标签；人工点异常项改标，最后按“通过本批”才真正落到标签目录。已确认页按标签分页复查，`/classic` 保留逐张模式。方向键移动选中框，`0–9` / `X` / `o` / `f`（数字残片）/ `d` 直接归类，`Enter` 看大图，`PageUp` / `PageDown` 翻页。大图里同时显示放大字形、来源 / 坐标与带红框的上下文；红框是候选 bbox，上下文取自原始页面，仅用于人工判断。

![审核工作台的矩阵复核页：每批 28 列 × 12 行共 336 个候选，按初始标签建议分批展示；点异常项改标，确认整批后才写入标签。图中为合成演示数据（96 条已确认、336 条未确认），真实工作区版式与操作相同。](/images/printed-digits/workbench-matrix.webp)

![逐张模式：放大字形、来源与坐标、带红框的页面上下文并排；上下文只用于人工判断，不进入模型。演示页同样由合成字形与谱线生成。](/images/printed-digits/workbench-classic.webp)

图里的字形、谱线与计数不是内部语料，而是为公开配图生成的合成演示集；真实工作区是同一套 `review.py`，只是规模不同。这样做是为了不披露受限的乐谱原图与裁片；界面的结构与交互没有改动。

审核推进到 `other` 与数字残片时，异常开始集中出现：有的候选像是数字被削掉了一半；有的宽字形怎么看都是两个数字粘在一起；有些 `tuplet` 候选明明在五线里，却一直存在。把这些点连起来以后，我的结论是：先别训练，候选生成要返工。

## 五、我们有时也背靠着背

我把审核里看到的异常逐类对回候选导出。问题不是某几个标签标错了，而是候选本身有三个具体的毛病。

回头统计，首次提取的 59,578 个候选里，`tuplet` 一个来源就占了 25,201 条，其中 23,760 条落在 staff 五线带内。我在洗数据时把它们判为 `excluded_nondigit`，但这其实是在给候选算法的产出打补丁。另一边，宽形两位数字被标签规则挡在 `0–9` 之外，截断的小节号 / 计数则根本没有完整字形可标。

我回到产品仓，把候选路径拆成三件事：截断恢复、粘连拆分、五线内剔除。三件事都只影响 `--dump-training-glyphs`，不改变读数。

**被截断的号带边缘。** `printed_measure` 的号带先按连通域取字；如果数字正好压在号带的左右边界上，种子组件只是它的一部分。修复没有简单地把窗口放大：它在整页二值图上按同一套 `line_ink_mask` 重新求连通域，取与种子重叠最多的完整组件；新框必须仍在原号带上下边界 ±2 px 内，面积不超过种子的 16 倍，宽或高不超过原带高（`span`）的 8 倍，否则退回原字形。

纵向不恢复。早期版本也做过纵向扩回，结果把号带上方的歌词（比如“Roselia”）吸进候选区，ishizue 第 98 小节的读数从 118 变成了 1。横向恢复只处理被左右边界切断的小节号和计数；宁可不产出，也不把音符、歌词吞进来。最终全量 A/B 中，恢复出 53 个完整字形；早前一组 124 条待定候选里，18 条恢复或并回，105 条不变，1 条旧 live 缺失。

**粘在一起的两位数字。** 模板阶段一个候选只能输出一个类别；但号带与文字带时常把“64”“00”“44”这种大号两位数字当成一个连通域导出。按标签规则，一个连通域里的多位数字不能拆开标，于是它们只能进 `other` 或数字残片（当时叫 `uncertain`）；审核时看起来就像是“真数字被当成了非数字”。

修复只发生在候选侧：`split_touching_digits` 沿宽度方向找切点，输出两个紧 bbox 的子字形；只有在 `collect_number_training_glyphs` 里打开 `split_wide`，`read_printed_numbers` 与 `number_tokens_light` 保持不拆。切点搜索限制在整字宽度的 30%–70%，两侧各丢 0–2 列；整字必须是大号（高度超过 `glyph_max_height_deg + 0.01`）且宽高比在 1.15–2.1 之间；两个半字各自高度 ≥ 0.70×整字、宽高比在 0.12–1.0；半字模板得分 ≥ 0.60，首名与次名的分差 ≥ 0.10。不满足就返回空，不拆。

这个 margin 门是后来加的。没有它时，45×30 的符头加线、字母 H 的左右竖笔都会被拆成 4+8、1+1，因为两半都“像数字”，模板分能到 0.8 以上，但首名与次名的差只有 0.00–0.09；真实大号两位号 64 / 00 / 44 / 84 的半字 margin 则在 0.11–0.19。整字宽高比也一样：真两位号是 1.24–1.50，H、B 与带弧的 8 是 1.00–1.10。把这两道门加上后，四个对照单元的拆分产物从 1,901 条降到 312 条，H 形误拆从 27 条降到 0。

更贵的一次教训是拆分曾经接进读数路径。早期版本里，`read_printed_numbers` 也拆；结果 36 个单元有 220 处 `printed` 发生变化：rosen 的小节 1 从 `1` 变成 `1111`，schubert 出现 `0→11`、`0→7`、`4→14`，hanabi 出现 `0→64`，stay_with_me 出现 `1→0`。根因有两层：拆出来的半字会落进 light 路径（字高上限 1.4 deg），同时打乱了 token 的合并顺序。最后把拆分严格限制在候选导出；全量 36 单元的读数与 HEAD 逐字节相同。现在测试里有一条专门守这个：候选导出会拆，读数不拆。

回看首次提取结果中 97 条宽形两位数字候选：72 条拆成两个单字，1 条拆出 3 个重叠候选，23 条保持单字（多为 B、田、副歌、带弧 8 等非数字），1 条没有候选；真两位号（44 / 40 / 84 / 60 / 64 / 06 / 00 / 04 / 09 / 46 / 66 / 99 / 94 / 48 等）被拆开，H 形窄条噪声为 0。

**五线内没有候选。** `tuplet` 在首次提取里是最大的单一来源，有 25,201 条候选；其中 23,760 条来自谱表内腔，也就是五条线之间。小节号、反复次数与三连音数字印在五线之外；五条线之间只会采到谱线、符干、符梁与符头碎片。把五线内的采样当候选，等于给后续清洗和训练塞进四成池子的噪声。

修复后的做法是把位置规则放进导出本身：对每个非 TAB 候选，取每个 staff 行五条线的 y 区间；若 bbox 中心落在任一带内，或与带重叠至少自身高度的一半，就不导出，也不占去重框。`tuplet` 只扫谱线上方带（`staff_top − 2.6..0.35 deg`），不再扫谱表内腔。判断口径与研究侧 `inside_staff_five_lines` 保持一致。

相对改动前的 HEAD 基线<sup class="fn-ref">9</sup>（重编 exe 后 59,595 条），候选净减少 23,908 条：新增 213、减少 24,121，最终为 35,687 条。新增的 213 个里，恢复完整字形 53、两位号拆出 154 个半字、无重叠新几何 6；减少的 24,121 个里，23,990 是 `tuplet`（其中 23,981 来自五线内带），77 是 `repeat_ending`，39 是 `printed_measure`，15 是 `multi_rest_count`。`tuplet` 从 25,261 降到 1,271，拍号排除在提取时命中 1 条（后经核对是第 117 小节印刷号，改为标签 `1`；最终 0 条）。以上是修复后提取口径；首轮清洗后发布池为 35,598 条。

![候选来源构成：首次提取（59,578）与修复后（35,687；首轮清洗后发布池 35,598）。三连音邻域减少 23,930（−95.0%），是候选池缩小的主因；printed_measure 与 multi_rest_count 的小幅净增来自截断恢复与两位数字拆分。](/images/printed-digits/candidate-sources.webp)

真正让这次改动能收尾的是读数对照：全量 36 单元的 `skeleton.json`、`measure.json`、`purify/systems.json` 共 108 个文件与 HEAD 逐字节相同，`meta` 与 `warnings` 也没有变化。新增单测覆盖了横向恢复、纵向不恢复、拆分门、H 形不拆，以及“候选导出拆、读数不拆”；骨架测试 87 个用例 / 92,314 个断言与导出测试 252 个断言全部通过。

候选修完以后，下一步是把已有的 34,855 条旧标签尽可能继承过来，而不是让 3 万多条人工判断重来。同 `candidate_id` 直接继承；旧 ID 不在新提取中的，按同一 unit、同一页的几何关系迁移（同源 IoU ≥ 0.75、跨源同框 IoU ≥ 0.85、同源新完整字形包含旧框、弱重叠 IoU ≥ 0.5）；拍号排除与非数字剔除分别处理。最后继承 34,721 条标签（同 ID 34,670，几何映射 55，再合并去重 4 条）、587 条非数字排除；拍号排除 0 条；其余候选进入首轮复核。

77 个旧宽 `other` 父候选没有继承 `other`；它们的 154 个子候选全部重新标注。这是有意为之：父候选当初被归为 `other`，很可能只是因为“粘在一起无法拆”；现在拆开了，应该重新看，而不是把旧负标签传给两个真数字。

丢失的旧标签共 53 条：40 条正类、11 条 `other`、2 条旧 `uncertain`（现数字残片）。40 条正类全部属于首次提取与 HEAD 之间的漂移——旧候选在 HEAD 已不存在，原因是更早的调号修复改变了部分切分与裁片原点；与本次候选修复直接相关的新损失，只有 8 条 `tuplet` 碎片（7 条 `other`、1 条旧 `uncertain`），而对应的计数 / 合并候选已经由其他旧标签继承。换句话说，本次修复没有丢掉正类标签。

迁移后首轮清洗继续推进：97 条 `uncertain` 统一更名为 `digit_fragment`（数字残片），标签重绑到最终 manifest `b486a16c…`。首轮收口时，最终候选池 35,598 条，已标 35,011 条（正类 28,977、`other` 5,937、数字残片 97），所有候选均已有确定归类；非数字剔除 587 条、拍号排除 0 条（唯一误命中已纠正为 `1` 类）。

到这里，首轮清洗结束：最终池 35,598 条，标签 35,011 条。下一步是把最终数据和标签发出去。

## 六、我就会告诉你，你是哪一个

最终候选池 **35,598** 条；首轮标签 **35,011** 条，其中正类 28,977（0–9 共 28,362，X 615）、`other` 5,937、数字残片 97；非数字剔除 587 条，拍号排除 0 条。所有候选都有确定归类。校验：35,011 + 587 = 35,598。

正类 0–9 + X 的分布如下：

| 标签 |  数量 | 标签 |  数量 |
| ---- | ----: | ---- | ----: |
| 0    | 2,156 | 6    | 2,616 |
| 1    | 4,825 | 7    | 2,638 |
| 2    | 2,667 | 8    | 1,994 |
| 3    | 3,491 | 9    | 1,172 |
| 4    | 2,203 | X    |   615 |
| 5    | 4,600 |      |       |

类别分布很不均衡：1、5、3 多，X 与 9 少；这也是后面要按 unit 聚类报区间、单独报 X 的 recall / precision 的原因。`other` 仍有 5,937 条，里面混着 O 形字母与符号，未来做负样本前必须过滤；数字残片不进主训练与主指标。所有这些都还是 first pass，未做二审；标签文件只记录 `candidate_id`、标签与溯源信息，不存裁片。

把修复后的候选和首轮标签放出来，是这次工作的另一个目的。研究仓 [AIAOMR-research](https://github.com/aleksey-45/AIAOMR-research) 保存研究计划、数据脚本、审阅工具、标签与实验记录；`original` 与 `clean` 数据包在 [数据集 Release](https://github.com/aleksey-45/AIAOMR-research/releases/tag/dataset-2026-12-31)。产品仓 [AIAOMR](https://github.com/aleksey-45/AIAOMR) 保存运行链与本次的两笔候选修复（`a19bbe7e`、`7f1b57a5`）。

发布按 MNIST 的方式组织，不再自己造版本号。`original/` 保留 35,598 条候选的完整首轮快照：原生分辨率 mask、context 裁片、manifest（来源、bbox、坐标系、哈希与 provenance）、35,011 条首轮人工标签（截至 2026-12-31 01:01；未二审）和 587 条排除。`clean/` 是训练视图：只留 `0–9` 和 `X` 共 11 类、28,384 条正类，按 unit 固定分为 train 17,983、test 3,786（3 个 P 留出单元）和 external 6,615（9 个 V 视频截图单元）；提供 MNIST 式 gzip IDX 图像/标签文件（24×16 灰度，标签 0–10，10 为 X），以及 `class-order.txt`、`examples.csv`、`split.json`。图像与标签采用与 MNIST 相同的 CC BY-SA 3.0，代码沿用 Apache-2.0；提取、合并、审阅和发布脚本（`extract.py`、`merge_units.py`、`review.py`、`export_release.py`）一并公开。固定标识仍是产品 commit `7f1b57a5`、exe `42dbf6cf…`、manifest `b486a16c…`。

图像现在可以公开，所以发布包含单字 mask 与页面 context 裁片，但不包含 truth、V 帧或未裁剪的整页原件；产品 `dump/` 也不进包。`clean` 的训练标签仍是首轮、未二审：它已经把 `other`、数字残片和排除项拿掉，并按 unit 做了防泄漏划分，但训练前仍要完成 truth 对齐与二审。标签与 manifest 哈希、产品 commit / exe 绑定得很紧；换一个产品版本重提取，会得到新的 `candidate_id`。

模型实验还没开始，权重也还没有。计划里最终只把选中的模型以 C++ 权重和推理带回产品，运行链仍不需要 Python 或 GPU。权重是否公开另行决定：用内部语料训练的权重默认不公开；若只使用公开 / 合成数据训练，可以单独发布。

接下来要做的是：先审计 truth 网格与 X（`dead` / `Muted`）的缺失，再做真值对齐与二审；写 `PREREG.md`；实现训练 harness，在 C0–C4 与自然 P/V 上跑 B0、经典模型与 CNN；再做拒认、校准、hard negatives 与端到端回流。发布包已经固定了 unit 级的 train / test / external 划分；研究仓里的计划与审计文档更详细，这里不展开。

这篇文章想说的，不是“模板不行”，而是：模型能学到的，只是候选池里有的东西。模板匹配换成数字识别，看起来像一次模型替换；走完一圈才发现，真正先要动的是候选。先把候选修对，再换模型。

*章节标题取自张枣《何人斯》（1984）。*

<hr />

<ol class="footnotes">
<li id="fn-1">Pacha, A. The Challenge of Reconstructing Digits in Music Scores. In <i>Proceedings of the 3rd International Workshop on Reading Music Systems</i> (WoRMS 2021), pp. 4–7. 预印本：<a href="https://arxiv.org/abs/2212.00378">arXiv:2212.00378</a>；元数据：<a href="https://repositum.tuwien.at/handle/20.500.12708/58655">TU Wien reposiTUm</a>。</li>
<li id="fn-2">Audiveris issue <a href="https://github.com/Audiveris/audiveris/issues/1008">#1008</a> 与 PR <a href="https://github.com/Audiveris/audiveris/pull/1081">#1081</a>（访问于 2026-12-30）。</li>
<li id="fn-3">Rebelo, A., Fujinaga, I., Paszkiewicz, F., Guedes, C., &amp; Cardoso, J. S. Optical music recognition: state-of-the-art and open issues. <i>International Journal of Multimedia Information Retrieval</i>, 1(3), 173–190, 2012.</li>
<li id="fn-4">Shatri, E., &amp; Fazekas, G. Optical Music Recognition: State of the Art and Major Challenges. 2020. <a href="https://arxiv.org/abs/2006.07885">arXiv:2006.07885</a>.</li>
<li id="fn-5">Casey, R. G., &amp; Lecolinet, E. A Survey of Methods and Strategies in Character Segmentation. <i>IEEE Transactions on Pattern Analysis and Machine Intelligence</i>, 18(7), 690–706, 1996.</li>
<li id="fn-6">Pal, U., Belaïd, A., &amp; Choisy, C. Touching numeral segmentation using water reservoir concept. <i>Pattern Recognition Letters</i>, 24(1–3), 261–272, 2003.</li>
<li id="fn-7">Hochuli, A. G., Britto Jr., A. S., Saji, D. A., Saavedra, J. M., Sabourin, R., &amp; Oliveira, L. S. A comprehensive comparison of end-to-end approaches for handwritten digit string recognition. <i>Expert Systems with Applications</i>, 165, 114196, 2021.</li>
<li id="fn-8">Shi, B., Bai, X., &amp; Yao, C. An End-to-End Trainable Neural Network for Image-Based Sequence Recognition and Its Application to Scene Text Recognition. <i>IEEE Transactions on Pattern Analysis and Machine Intelligence</i>, 39(11), 2298–2304, 2017.</li>
<li id="fn-9">首次提取的 59,578 条由更早的产品 exe 提取；改动前 HEAD 重编为 59,595 条。两者 17 条差异主要来自首次提取之后、HEAD 之前已经合入的一次五降号调号修复：它改变了部分 header / 小节切分与 TAB 裁片原点。读数零变化的 A/B 以 HEAD 为基线，不把这段已有漂移算到本次候选修复头上。</li>
</ol>
