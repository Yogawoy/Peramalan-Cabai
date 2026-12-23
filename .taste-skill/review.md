# SiPeramalan Cabai — desain Streamlit

Direction: framed-sheet, seed 357033213. No redraws. The main data hue uses chili red in place of the dealt teal; the frame uses a pale green grey. Existing Plus Jakarta Sans typography is retained, with a system sans-serif fallback.

Product identity: an original inline chili SVG, monthly prices in rupiah per kilogram, and the latest price's position against the 2016–2023 average. All figures come from the existing model bundle; no sample data or external images were added.

Screen questions:
- Dashboard: where does the last observed chili price sit against its historical trend?
- Simulation: what price does the model predict from the supplied conditions?
- Evaluation: how did the model perform on the 2023 test data?
- History: which observations are included in the selected years?

Verification:
- Streamlit AppTest rendered all four screens without exceptions.
- A prediction was submitted with a changed price input without exceptions.
- Browser checks covered the dashboard, prediction form and output, evaluation, and history.
- Browser viewport checks covered desktop, tablet, and phone layouts. Phone navigation folds into the native Streamlit menu, and clearing history filters displays its empty state.
- Source style lint: 0 FAIL, 0 WARN. Git diff whitespace check passed.
- The standalone skill inspector was not run; browser verification used the available Computer Use interface. No automated contrast or pixel-level score is claimed.

Changes after visual review: stack prediction spread statistics to avoid narrow cells; stack native columns below 1100px; use automatic sidebar state; ensure the selected navigation button remains readable on hover.

Remaining limits: native Streamlit data tables scroll horizontally on small screens. The Google Fonts import needs network access; a local system sans-serif is used if unavailable. Screenshot inspection is qualitative, and this change does not reevaluate model quality.
