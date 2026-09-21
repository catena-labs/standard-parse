---
"standard-matchers": patch
---

Make `toMatchSchema` fail closed when `issues` is a truthy non-array value
instead of throwing `TypeError: issues.map is not a function` while formatting
the matcher message
