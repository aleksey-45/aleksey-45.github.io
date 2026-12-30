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

当然，在动手洗数据之前，我肯定会先去查有没有现成可用的数据集或权重。

离问题最近的是 Pacha 在 WoRMS 2021 的短文 *The Challenge of Reconstructing Digits in Music Scores*<sup class="fn-ref">1</sup>：它指出，乐谱里的数字不仅受图像获取条件影响，还高度依赖上下文———同一个“3”既可能是指法，也可能改变节奏；仅靠图像分类不足以解决数字重建的全部问题。文章分析了问题，但没有发布可直接使用的数据集或权重。所以它其实对我没什么帮助，毕竟上下文问题又不在这里解决。

Audiveris 的 issue #1008 与 PR #1081 则是另一个侧面的证据：多小节休止的“41”被读成“4”，修复涉及多位数计数与相邻字形的重分类<sup class="fn-ref">2</sup>。这类错误不在“把单个字形分对”，而在候选切分与 token 组装。它提醒我数字任务的边界一直延伸到候选生成，甚至有些情况下候选生成更值得关注。

OMR 的综述（Rebelo 等<sup class="fn-ref">3</sup>；Shatri 与 Fazekas<sup class="fn-ref">4</sup>）覆盖整页识别、谱表 / 符号定位与序列建模，数字通常只作为附带的符号类别出现，而不是独立的评测对象。这很正常，并不出乎意料。

通用数字识别里也有大量可借的方法。先切分再识别的路线讨论过粘连数字分割（Casey 与 Lecolinet<sup class="fn-ref">5</sup>；Pal 等<sup class="fn-ref">6</sup>），Hochuli 等<sup class="fn-ref">7</sup> 系统比较了手写数字串的端到端方法，Shi 等<sup class="fn-ref">8</sup> 的 CRNN 则把整串交给 CTC。

它们的训练域肯定都是手写数字串或自然场景文字，与乐谱印刷数字的字形、获取退化，以及“数字 + X + 非数字负样本”的边界都不同。公开的通用数字集（如 Chars74K EnglishFnt、TMNIST，或字体渲染集）可以作补充或外部验证，但无法代替一份来自真实乐谱、带候选分布与困难负样本的评测集。

结论很直接：没有现成的东西可以直接用，得自己造一个。既然要给真实运行链做数据，候选就应该从产品的同一条路径里来，用产品的裁切框裁出。

## 三、谁使眼睛昏花？

候选直接来自产品仓的只读导出开关 `--dump-training-glyphs <dir>`。它不改变运行结果，只把分类器真正看到的单字候选原样写出：原始分辨率的二值 mask、页面 bbox、坐标系、来源与页码 / 系统号；`schema_version=2` 会额外附上一张灰度上下文裁片以供人工复核。导出不携带 truth、标签、预测值或置信度。这样我可以只靠谱面跑满全部 36 个正式 P/V 单元，不必先等那些我还没有补充 truth 的单元。

第一次全量提取得到了 **59,578** 条未标候选：

| 来源 `source`      | 取法                                             |   首次提取 |
| ------------------ | ------------------------------------------------ | ---------: |
| `tab`              | 进入分类管线的非括号单字候选（含难例与细体 `x`） |     20,803 |
| `printed_measure`  | `number_tokens` 的单字框（小节号所在的地带）     |     11,660 |
| `repeat_ending`    | 谱表上方小文字带（反复次数、房号等）             |      1,702 |
| `multi_rest_count` | 多小节休止粗条门内的宽候选                       |        205 |
| `tuplet`           | 谱线附近宽邻域粗捞（当时还包含五线内腔）         |     25,201 |
| `tempo`            | `TempoText`（bpm > 0）区域连通域                 |          7 |
| 合计               |                                                  | **59,578** |

我的 `source_group` 只分 `tab` 与 `non_tab` 两组：`tab` 源单独一组，其余五个都归 `non_tab`。仅用于分层统计与加权对照。主训练打算把两组数字放在一起；评估时再按来源分层看。

printed_measure 取的是小节号所在地带上真实印出来的单个数字；其中 printed 字段里的 65 只表示“这一格对应第 65 小节”，并不代表这里有一个写着“65”的小节编号字形。multi_rest_count 先定位多小节休止的粗条，再在条内取候选，避免计数数字被截走。

repeat_ending 和 tuplet 则更宽：前者的文字带里会带出字母、符干和竖线，后者没有专门的数字检测器，会有很多非数字的奇怪碎片。但是我需要这些数据，所以我接下来会进行人工二次审核。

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

候选的原始 mask、上下文裁片与原始导出留在本地 `build/`，不进 git；进入仓库的是清单（bbox、坐标系、哈希与 provenance）、标签、排除清单、schema 与脚本。发布时怎么切分，后面再说。

此时我手上有 **59,578** 条未标候选。下一步不是训练，而是把它们放到审核台上，由我进行令人忍俊不禁的人工审核。

## 四、究竟那是什么人？

带着这 59,578 条候选，我让 AI vibe 了一个明显很 slop 的审核工作台（没有说其他工作是手写的，只是它作为有 web UI 的东西最容易成为 slop）来方便我做审核。当然，大部分内容都已经归类了，我只要把那些质量过低的数据和混进去的垃圾扔掉就行。

![审核工作台的矩阵复核页：每批 28 列 × 12 行共 336 个候选，按初始标签建议分批展示；点异常项改标，确认整批后才写入标签。图中为合成演示数据（96 条已确认、336 条未确认），真实工作区版式与操作相同。](/images/printed-digits/workbench-matrix.webp)

![逐张模式：放大字形、来源与坐标、带红框的页面上下文并排；上下文只用于人工判断，不进入模型。演示页同样由合成字形与谱线生成。](/images/printed-digits/workbench-classic.webp)

> 图里的字形、谱线与计数不是内部语料，而是为公开配图生成的合成演示集；真实工作区是同一套 `review.py`，只是规模不同。这样做是为了不披露受限的乐谱原图与裁片；界面的结构与交互没有改动。

审核推进到 `other` 与数字残片时，异常开始集中出现：有的候选像是数字被削掉了一半；有的宽字形怎么看都是两个数字粘在一起；有些 `tuplet` 候选明明在五线里却被纳入了进来。

于是我显然对产品的候选质量感到不满，让 AI 回去改候选生成算法了。

## 五、我们有时也背靠着背

于是就要回到产品仓修复候选路径。其中一部分可能涉及到 AIAOMR 的工作流程，另一部分只影响导出。

**小节数字边缘被截断。** `printed_measure` 先按连通域取字；如果数字正好压在小节号所在地带的左右边界上，种子组件只是它的一部分。修复没有简单地把窗口放大：它在整页二值图上按同一套 `line_ink_mask` 重新求连通域，取与种子重叠最多的完整组件；新框必须仍在原小节号所在地带上下边界 ±2 px 内，面积不超过种子的 16 倍，宽或高不超过原带高（`span`）的 8 倍，否则退回原字形。

**两位数字会发现粘连。** 模板阶段一个候选只能输出一个类别；但小节号所在地带与文字带时常把“64”“00”“44”这种大号两位数字当成一个连通域导出。按标签规则，一个连通域里的多位数字不能拆开标，于是它们只能进 `other` 或数字残片（当时叫 `uncertain`）；审核时看起来就像是“真数字被当成了非数字”。

修复只发生在候选侧：`split_touching_digits` 沿宽度方向找切点，输出两个紧 bbox 的子字形；只有在 `collect_number_training_glyphs` 里打开 `split_wide`，`read_printed_numbers` 与 `number_tokens_light` 保持不拆。切点搜索限制在整字宽度的 30%–70%，两侧各丢 0–2 列；并要求整字必须是大号（高度超过 `glyph_max_height_deg + 0.01`）且宽高比在 1.15–2.1 之间；此外还要求两个半字各自高度 ≥ 整字的70%、宽高比在 0.12–1.0 内；半字模板得分 ≥ 0.60，首名与次名的分差 ≥ 0.10。

**五线内不应该产生候选。** `tuplet` 在首次提取里是最大的单一来源，有 25,201 条候选；其中 23,760 条来自谱表内腔，也就是五条线之间。小节号、反复次数与三连音数字印在五线之外；五条线之间只会采到谱线、符干、符梁与符头碎片。把五线内的采样当候选，等于给后续清洗和训练塞进四成池子的噪声。

修复后的做法是把位置规则放进导出本身：对每个非 TAB 候选，取每个 staff 行五条线的 y 区间；若 bbox 中心落在任一带内，或与带重叠至少自身高度的一半，就不导出，也不占去重框。`tuplet` 只扫谱线上方带（`staff_top − 2.6..0.35 deg`）。

相对改动前的 HEAD 基线<sup class="fn-ref">9</sup>（重编 exe 后 59,595 条），候选净减少 23,908 条：新增 213、减少 24,121，最终为 35,687 条。

新增的 213 个里，恢复完整字形 53、两位号拆出 154 个半字、无重叠新几何 6；减少的 24,121 个里，23,990 是 `tuplet`（其中 23,981 来自五线内带），77 是 `repeat_ending`，39 是 `printed_measure`，15 是 `multi_rest_count`。`tuplet` 从 25,261 降到 1,271，拍号排除在提取时命中 1 条（后经核对是第 117 小节印刷号，改为标签 `1`；最终 0 条）。以上是修复后提取口径；首轮清洗后发布池为 35,598 条。

![候选来源构成：首次提取（59,578）与修复后（35,687；首轮清洗后发布池 35,598）。三连音邻域减少 23,930（−95.0%），是候选池缩小的主因；printed_measure 与 multi_rest_count 的小幅净增来自截断恢复与两位数字拆分。](/images/printed-digits/candidate-sources.webp)

候选修完以后，下一步是把已有的 34,855 条旧标签尽可能继承过来。同 `candidate_id` 直接继承；旧 ID 不在新提取中的，按同一 unit、同一页的几何关系迁移（同源 IoU ≥ 0.75、跨源同框 IoU ≥ 0.85、同源新完整字形包含旧框、弱重叠 IoU ≥ 0.5）。最后继承了 34,721 条标签（同 ID 34,670，几何映射 55，再合并去重 4 条）、587 条非数字排除。

迁移后首轮清洗继续推进：97 条 `uncertain` 统一更名为 `digit_fragment`（数字残片），标签重绑到最终 manifest `b486a16c…`。数据集的建立工作就差不多完成了。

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

可以看到类别分布很不均衡：1、5、3 多，X 与 9 少；这也是后面要按 unit 聚类报区间、单独报 X 的 recall / precision 这两个指标的原因。

相关数据集和工作代码已经开源发布：

研究仓 [AIAOMR-research](https://github.com/aleksey-45/AIAOMR-research) 保存研究计划、数据脚本、审阅工具、标签与实验记录

`original` 与 `clean` 数据包在 [数据集 Release](https://github.com/aleksey-45/AIAOMR-research/releases/tag/dataset-2026-12-31)

产品仓 [AIAOMR](https://github.com/aleksey-45/AIAOMR) 保存运行链与本次的两笔候选修复（`a19bbe7e`、`7f1b57a5`）

下一步工作是：先审计 truth 网格与 X（`dead` / `Muted`）的缺失，再做真值对齐与二审；写 `PREREG.md`；实现训练 harness，在 C0–C4 与自然 P/V 上跑 B0、经典模型与 CNN；再做拒认、校准、hard negatives 与端到端回流。

发布包已经固定了 unit 级的 train / test / external 划分；研究仓里的计划与审计文档更详细，这里不展开。

AI slop 真难改，他们什么时候优化一下 AI 的叙述能力，让 AI 知道哪些是垃圾，哪些才是真正需要汇报的东西，我还能说什么呢。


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
