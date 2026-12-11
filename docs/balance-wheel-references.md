# Balance wheel implementation references

MagicPlanner's wheel uses original vanilla JavaScript and SVG annular-sector geometry. No code, bundled library, CDN asset or persistence service was copied from the repositories below. The wheel stores optional monthly scores in the planner's existing account state and backup format.

The following public sources were inspected on 2026-12-11:

- [codescale/Wheel-Of-Life](https://github.com/codescale/Wheel-Of-Life/tree/1bb5d34144fe8383b190be9c24f2ecb9229dbaf6): configurable sphere names/colors and 1–10 scores with equal polar-area sectors. [MIT license, Matthias Kappeller](https://github.com/codescale/Wheel-Of-Life/blob/1bb5d34144fe8383b190be9c24f2ecb9229dbaf6/LICENSE). Its ApexCharts dependency was not adopted.
- [MahmoodSeoud/circalify](https://github.com/MahmoodSeoud/circalify/tree/3de202017dde032311fb708130feab8f107853ce): dependency-free JS/SVG circular segments and interaction callbacks. [MIT license, Mahmood Seoud, 2025](https://github.com/MahmoodSeoud/circalify/blob/3de202017dde032311fb708130feab8f107853ce/LICENSE). The [layout-calculator](https://github.com/MahmoodSeoud/circalify/blob/3de202017dde032311fb708130feab8f107853ce/src/layout-calculator.js) was considered as a geometry reference; MagicPlanner implements its own sector paths.
- [Greenheart/lifewheel](https://github.com/Greenheart/lifewheel): considered as a UX reference; its Svelte/Vite implementation and AGPL-3.0 source were not incorporated.

The implemented interaction uses ten radial levels per sphere. A pointer gesture previews scores, then saves once at completion. Named native range controls provide a keyboard and touch alternative. Archiving a sphere preserves prior monthly scores.
