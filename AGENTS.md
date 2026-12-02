<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Persist saved checks as input/result/checklist snapshots in Cloud with owner-scoped RLS; Admin grants read-only cross-owner access to preserve original results.
- Keep one root auth provider/listener; gate saved-entry routes under the integration-style client-only authenticated layout.

- Keep legal-source metadata and explanatory updates in legalSources/checkFlow; only export existing source constants from the engine so decision branches stay unchanged.
- Keep browser PDF generation dynamically loaded from the result export control; prepare the file before the download click to preserve mobile user activation.
- Use an un-nested saved-check detail route so the list page cannot swallow detail navigation.
- Save protocol metadata with new result snapshots and display archived snapshots without recalculation; this preserves the original legal date and findings.
