// Enlarger — Safelight extension (GPL-3.0-or-later).
//
// Prints the photo through an enlarger onto variable-contrast paper, in grey
// or as three colour plates. The paper and taking models are ported from
// Mimizan by Dragan Bojovic (GPL-3.0-or-later), https://github.com/Draganito/mimizan:
// paper.ts from crates/mimizan-core/src/paper.rs, taking.ts from mix.rs and
// plate.rs. Registers the two stages (stages.ts), supplies the paper's table
// (table.ts) and adds the Develop panel (Panel.ts).

import { EnlargerPanel } from "./Panel";
import { PANEL_ID, STAGE, TABLE_KEY, resetPatch } from "./params";
import { api, initRuntime } from "./runtime";
import type { SafelightAPI } from "./safelight";
import { allStages } from "./stages";
import { paperTableData } from "./table";

function reset(): void {
  const dev = api().stores.useDevelopStore.getState();
  dev.setDynParams(resetPatch());
  void dev.commitEdit("Enlarger reset", { detail: "All settings" });
}

export function activate(host: SafelightAPI): void {
  initRuntime(host);
  for (const stage of allStages()) host.registerProcessingStage(stage);
  host.setStageTexture(STAGE.paper, TABLE_KEY, paperTableData());

  host.registerPanel({
    id: PANEL_ID,
    title: "Enlarger",
    component: EnlargerPanel,
    // Just below Black & White (order 12), which it can print from.
    defaultDock: { module: "develop", direction: "right", order: 13, width: 280 },
    modules: ["develop"],
    onReset: reset,
  });
}

export function deactivate(): void {
  try {
    const host = api();
    for (const id of Object.values(STAGE)) host.unregisterProcessingStage(id);
  } catch {
    /* activate() never ran — nothing to tear down */
  }
}
