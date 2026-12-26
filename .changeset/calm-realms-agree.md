---
"standard-parse": patch
---

`safeParse`, `parse`, and `is` now throw the unsupported-async `TypeError` when
`validate()` returns a Promise from another JavaScript realm (an iframe or a
`node:vm` context). Previously `safeParse` returned the Promise, `parse`
returned `undefined`, and `is` returned `true`.
