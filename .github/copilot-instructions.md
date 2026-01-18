<!-- Copilot instructions for AI coding agents on this repo -->
# Copilot Instructions — USLabelProject

Purpose: short, actionable guidance so an AI coding agent can be productive immediately.

- **Big picture**: this is a Salesforce DX project (LWC + Apex). The UI is implemented as Lightning Web Components under `force-app/main/default/lwc/` and business logic lives in Apex classes under `force-app/main/default/classes/`. The main flow: user edits inputs in an LWC -> client performs validation -> LWC calls an `@AuraEnabled` Apex method which uses `Formula.recalculateFormulas(...)` to evaluate many computed fields in-memory and returns a filled SObject for rendering. Example entrypoints:
  - Apex: [force-app/main/default/classes/NutritionLabelController.cls](force-app/main/default/classes/NutritionLabelController.cls)
  - LWC: [force-app/main/default/lwc/nutritionLabel/nutritionLabel.js](force-app/main/default/lwc/nutritionLabel/nutritionLabel.js)
  - LWC template: [force-app/main/default/lwc/nutritionLabel/nutritionLabel.html](force-app/main/default/lwc/nutritionLabel/nutritionLabel.html)

- **Why structural decisions matter**:
  - Server-side formulas are computed without DML/select by calling `Formula.recalculateFormulas(...)` on a temporary SObject list — avoid adding DML or extra queries around this call.
  - The SVG output is rendered with `lwc:dom="manual"` and `innerHTML` in the component; changes to the DOM must respect this manual rendering approach (do not mix with template-driven SVG rendering).
  - PNG export encodes the SVG as a data URL before drawing onto a canvas — preserve encoding and scale logic when changing file naming or export size.

- **Key developer workflows / commands** (run from repository root):
  - Run unit tests for LWC: `npm test` (delegates to `sfdx-lwc-jest`).
  - Run ESLint: `npm run lint` (targets `**/{aura,lwc}/**/*.js`).
  - Format files: `npm run prettier` (project-prettier config targets Salesforce file extensions).
  - Watch tests: `npm run test:unit:watch`.
  - Pre-commit hooks: project uses `husky` + `lint-staged` configured in `package.json` (auto-runs prettier, eslint, and related tests on staged files).
  - See `package.json` for exact scripts and `lint-staged` config: [package.json](package.json)

- **Patterns & conventions in this repo**:
  - Apex methods called from LWC are `@AuraEnabled` and return/accept SObject types (e.g., `Nutrition_Data__c`). Keep signatures consistent with LWC callsite. See `NutritionLabelController.cls`.
  - Field naming follows Salesforce custom field conventions (`__c`, `__r` not used here). LWC `data-id` attributes map to SObject field API names (e.g., `data-id="Total_Carb_Input_g__c"`).
  - Client-side validation: components run two stages — HTML input validity (reportValidity/checkValidity) then business-specific numeric checks before calling Apex. Follow this two-step pattern for new forms.
  - When updating computed fields, the controller returns the same SObject populated with calculated `*_Disp__c` and `*_DV_Pct__c` fields — update LWC state by replacing the whole `labelRecord` object.

- **Integration points / external deps**:
  - Salesforce platform (no external network APIs). The build/test stack uses `@salesforce/sfdx-lwc-jest` and standard Node devDependencies in `package.json`.
  - Be mindful there are two similar project roots in the workspace: the repository contains an additional `USLabelProject/` subtree which mirrors files. Prefer the top-level `force-app` paths referenced above unless asked otherwise.

- **Tests & examples**:
  - Example unit tests for the LWC generator (if present) live under `force-app/main/default/lwc/*/__tests__/`. Use `sfdx-lwc-jest` patterns when adding tests.

- **When making changes**:
  - Keep Apex formula recalculation usage isolated — do not introduce DML around `Formula.recalculateFormulas(...)` unless persistence is explicitly required.
  - Preserve `lwc:dom="manual"` usage in SVG containers; move rendering into helper functions in the JS module rather than mixing template markup and manual DOM writes.
  - Update `package.json` scripts when introducing new dev tasks and add lint checks to `lint-staged` so pre-commit hooks cover the change.

- **Where to look first when debugging**:
  - LWC behavior: [force-app/main/default/lwc/nutritionLabel/nutritionLabel.js](force-app/main/default/lwc/nutritionLabel/nutritionLabel.js)
  - Apex computation: [force-app/main/default/classes/NutritionLabelController.cls](force-app/main/default/classes/NutritionLabelController.cls)
  - Tests and Jest config: `jest.config.js` and `sfdx-lwc-jest` usage in `package.json`.

- If anything here is unclear or you'd like additional examples (unit-test snippets, a suggested lint rule, or guidance for deploying to a scratch org), tell me which area to expand.
