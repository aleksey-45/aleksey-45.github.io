import type { LanguageFn } from 'highlight.js';

const KEYWORDS = [
  'if', 'elif', 'else', 'for', 'while', 'match', 'when', 'break', 'continue',
  'pass', 'return', 'class', 'class_name', 'extends', 'is', 'in', 'as',
  'const', 'enum', 'static', 'var', 'func', 'signal', 'await', 'yield',
  'breakpoint', 'super', 'self', 'void', 'assert', 'preload', 'load',
  'true', 'false', 'null', 'PI', 'TAU', 'INF', 'NAN',
  'and', 'or', 'not',
].join(' ');

const BUILT_INS = [
  'bool', 'int', 'float', 'String', 'StringName', 'Vector2', 'Vector2i',
  'Vector3', 'Vector3i', 'Vector4', 'Vector4i', 'Rect2', 'Rect2i',
  'Transform2D', 'Transform3D', 'Basis', 'Quaternion', 'Color', 'RID',
  'Object', 'NodePath', 'Dictionary', 'Array', 'PackedByteArray',
  'PackedInt32Array', 'PackedInt64Array', 'PackedFloat32Array',
  'PackedFloat64Array', 'PackedStringArray', 'PackedVector2Array',
  'PackedVector3Array', 'PackedColorArray', 'Callable', 'Signal', 'Variant',
].join(' ');

const gdscript: LanguageFn = (hljs) => ({
  name: 'GDScript',
  aliases: ['gd', 'godot'],
  keywords: {
    keyword: KEYWORDS,
    built_in: BUILT_INS,
  },
  contains: [
    hljs.HASH_COMMENT_MODE,
    {
      className: 'meta',
      begin: /@[A-Za-z_]\w*/,
    },
    {
      className: 'string',
      begin: /"""/,
      end: /"""/,
      contains: [hljs.BACKSLASH_ESCAPE],
    },
    hljs.QUOTE_STRING_MODE,
    hljs.APOS_STRING_MODE,
    hljs.C_NUMBER_MODE,
    {
      className: 'function',
      beginKeywords: 'func',
      end: /:/,
      contains: [
        hljs.UNDERSCORE_TITLE_MODE,
        { begin: /\(/, end: /\)/, contains: [hljs.APOS_STRING_MODE, hljs.QUOTE_STRING_MODE] },
      ],
    },
    {
      className: 'class',
      beginKeywords: 'class class_name',
      end: /:/,
      contains: [hljs.UNDERSCORE_TITLE_MODE],
    },
  ],
});

export default gdscript;
