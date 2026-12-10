import type { DeskState } from './types.ts'

export function deskHtml(nonce: string, cspSource: string, initial: DeskState): string {
  const boot = JSON.stringify(initial).replace(/</g, '\\u003c')
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${cspSource} 'unsafe-inline'; script-src 'nonce-${nonce}';" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Cursor Account Switcher and Usage</title>
  <style>
    :root {
      color-scheme: light dark;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Helvetica Neue", sans-serif;
      font-size: 14px;
      line-height: 1.4;
      font-weight: 400;
      -webkit-font-smoothing: antialiased;
    }
    html, body { min-height: 100%; }
    body { margin: 0 auto; max-width: 1080px; padding: 28px 32px 48px; color: var(--vscode-foreground); background: var(--vscode-editor-background); }
    header { display: flex; justify-content: space-between; gap: 16px; align-items: flex-end; margin-bottom: 18px; }
    h1 { margin: 0; font-size: 22px; font-weight: 600; letter-spacing: -0.02em; }
    h2 { margin: 0; font-size: 16px; font-weight: 600; letter-spacing: -0.015em; }
    h3 { margin: 0 0 10px; font-size: 12px; font-weight: 600; letter-spacing: 0.04em; text-transform: uppercase; color: var(--vscode-descriptionForeground); }
    .kicker { margin: 0 0 4px; letter-spacing: 0.04em; text-transform: uppercase; font-size: 12px; font-weight: 600; color: var(--vscode-descriptionForeground); }
    .actions { display: flex; flex-wrap: nowrap; gap: 8px; }
    button {
      font-family: inherit;
      font-size: 13px;
      font-weight: 600;
      letter-spacing: -0.01em;
      line-height: 1;
      white-space: nowrap;
      height: 32px;
      border-radius: 8px;
      border: 1px solid var(--vscode-button-border, transparent);
      background: var(--vscode-button-secondaryBackground, transparent);
      color: var(--vscode-button-secondaryForeground, var(--vscode-foreground));
      padding: 0 12px;
      cursor: pointer;
    }
    button.primary { width: 100%; background: var(--vscode-button-background); color: var(--vscode-button-foreground); }
    header button.primary { width: auto; }
    button:disabled { opacity: 0.55; cursor: default; }
    #notice { margin: 0 0 12px; font-size: 13px; }
    #notice[hidden] { display: none; }
    .using, .card {
      display: flex;
      flex-direction: column;
      border: 1px solid var(--vscode-panel-border, rgba(127,127,127,0.35));
      border-radius: 12px;
      background: var(--vscode-editor-background);
    }
    .using { gap: 12px; padding: 16px; border-color: var(--vscode-focusBorder); margin-bottom: 16px; min-width: 0; }
    .card { gap: 8px; padding: 12px; min-width: 0; }
    .card h2, .using h2 { font-size: 15px; overflow-wrap: anywhere; }
    .card .email, .using .email { font-size: 12px; overflow-wrap: anywhere; }
    .card button.primary { width: auto; height: 26px; padding: 0 10px; font-size: 12px; flex: none; }
    .head-actions, .card-row, .quiet { display: flex; align-items: center; gap: 12px; min-width: 0; }
    .head-actions, .card-row { flex-wrap: wrap; }
    .card-row { justify-content: space-between; }
    .quiet { flex-wrap: wrap; gap: 10px 14px; }
    .quiet button {
      height: auto;
      padding: 0;
      border: 0;
      background: transparent;
      color: var(--vscode-textLink-foreground, var(--vscode-descriptionForeground));
      font-size: 12px;
      font-weight: 500;
    }
    .summary { margin: 0; color: var(--vscode-descriptionForeground); font-size: 12px; }
    .identity { display: flex; justify-content: space-between; gap: 12px; align-items: flex-start; }
    .who { display: flex; gap: 10px; min-width: 0; align-items: flex-start; }
    .who .ico { width: 36px; height: 36px; border-radius: 10px; }
    .card-body { display: flex; flex-direction: column; gap: 10px; min-width: 0; }
    .section-label { margin: 2px 0 0; font-size: 11px; font-weight: 600; letter-spacing: 0.05em; text-transform: uppercase; color: var(--vscode-descriptionForeground); }
    .contract { display: flex; flex-wrap: wrap; gap: 6px 14px; }
    .contract-item { display: inline-flex; align-items: center; gap: 6px; min-width: 0; font-size: 12px; font-weight: 600; }
    .contract-item .ico { width: 20px; height: 20px; border-radius: 6px; }
    .kpis { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 8px; }
    .kpi { min-width: 0; padding: 10px; border-radius: 10px; background: color-mix(in srgb, var(--vscode-foreground) 6%, transparent); }
    .kpi span { display: block; color: var(--vscode-descriptionForeground); font-size: 11px; font-weight: 600; letter-spacing: 0.03em; text-transform: uppercase; }
    .kpi strong { display: block; margin-top: 4px; font-size: 16px; font-weight: 600; font-variant-numeric: tabular-nums; letter-spacing: -0.02em; }
    .mix { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; align-items: end; min-height: 120px; }
    .mix-col { display: flex; flex-direction: column; align-items: center; gap: 6px; min-width: 0; }
    .mix-col .shaft { width: 28px; height: 72px; border-radius: 8px; background: color-mix(in srgb, var(--vscode-foreground) 8%, transparent); display: flex; align-items: flex-end; overflow: hidden; }
    .mix-col .shaft i { display: block; width: 100%; height: 0; border-radius: 8px 8px 0 0; background: var(--vscode-progressBar-background, var(--vscode-button-background)); }
    .mix-col strong { font-size: 13px; font-variant-numeric: tabular-nums; }
    .mix-col span { color: var(--vscode-descriptionForeground); font-size: 11px; font-weight: 600; letter-spacing: 0.03em; text-transform: uppercase; text-align: center; }
    .model-board { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 8px; }
    .model-card { min-width: 0; padding: 10px; border-radius: 10px; border: 1px solid transparent; box-sizing: border-box; background: color-mix(in srgb, var(--vscode-foreground) 6%, transparent); overflow: visible; }
    .model-card > strong { display: block; font-size: 13px; font-weight: 600; overflow-wrap: anywhere; }
    .model-card .spend { display: block; margin-top: 4px; font-size: 12px; font-weight: 600; font-variant-numeric: tabular-nums; }
    .cloud { display: flex; flex-wrap: wrap; gap: 6px; max-height: 140px; overflow: auto; }
    .cloud span { padding: 4px 8px; border-radius: 99px; background: color-mix(in srgb, var(--vscode-foreground) 8%, transparent); font-size: 12px; }
    .chart { display: flex; align-items: flex-end; gap: 6px; height: 96px; overflow-x: auto; }
    .col { flex: 1 0 26px; display: flex; flex-direction: column; align-items: center; justify-content: flex-end; height: 100%; min-width: 0; }
    .col i { width: 14px; border-radius: 4px 4px 0 0; background: var(--vscode-progressBar-background, var(--vscode-button-background)); display: block; }
    .col span { margin-top: 4px; color: var(--vscode-descriptionForeground); font-size: 10px; white-space: nowrap; }
    @media (max-width: 760px) { .kpis, .mix { grid-template-columns: 1fr 1fr; } }
    .usage-tile, .hero {
      min-width: 0;
      border-radius: 10px;
      background: color-mix(in srgb, var(--vscode-foreground) 6%, transparent);
    }
    .usage-tile { display: flex; gap: 8px; align-items: flex-start; padding: 8px 10px; }
    .usage-tile div, .hero { min-width: 0; }
    .usage-tile span, .hero-top span { display: block; color: var(--vscode-descriptionForeground); font-size: 11px; font-weight: 600; letter-spacing: 0.03em; text-transform: uppercase; }
    .usage-tile strong { display: block; margin-top: 2px; font-size: 13px; font-weight: 600; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
    .hero { padding: 12px; }
    .grant { display: grid; grid-template-columns: minmax(0, 0.8fr) minmax(0, 1.2fr) minmax(0, 1.1fr); gap: 16px; }
    .grant-fact .k { display: block; color: var(--vscode-descriptionForeground); font-size: 11px; font-weight: 600; letter-spacing: 0.04em; text-transform: uppercase; }
    .grant-fact strong { display: block; margin-top: 4px; font-size: 20px; font-weight: 600; letter-spacing: -0.03em; line-height: 1.15; }
    .grant-fact p { margin: 6px 0 0; color: var(--vscode-descriptionForeground); font-size: 12px; }
    .free-line { margin-top: 8px; color: var(--vscode-foreground); font-size: 12px; font-weight: 600; }
    @media (max-width: 760px) { .grant { grid-template-columns: 1fr; } }
    .capacity { display: flex; align-items: center; gap: 10px; margin-bottom: 8px; }
    .capacity span { display: block; color: var(--vscode-descriptionForeground); font-size: 11px; font-weight: 600; letter-spacing: 0.04em; text-transform: uppercase; }
    .capacity .figure { font-size: 22px; font-weight: 600; letter-spacing: -0.03em; line-height: 1.1; text-transform: none; letter-spacing: -0.03em; }
    .hero-top, .note, .fold summary, .ledger-row { display: flex; align-items: center; gap: 8px; min-width: 0; }
    .note { align-items: flex-start; margin: 8px 0 0; color: var(--vscode-descriptionForeground); font-size: 12px; }
    .note-copy { min-width: 0; font-weight: 400; font-size: 12px; }
    .ledger { display: flex; flex-direction: column; }
    .ledger-row { display: grid; grid-template-columns: 22px minmax(0, 1fr) auto; width: 100%; padding: 8px 0; border-bottom: 1px solid var(--vscode-panel-border, rgba(127,127,127,0.22)); }
    .ledger-row span { color: var(--vscode-descriptionForeground); font-size: 13px; }
    .ledger-row strong { font-size: 13px; font-variant-numeric: tabular-nums; }
    .ledger-row .ico { width: 22px; height: 22px; }
    .ico { flex: none; width: 28px; height: 28px; display: grid; place-items: center; border-radius: 8px; color: var(--vscode-button-background, var(--vscode-foreground)); background: color-mix(in srgb, var(--vscode-button-background, var(--vscode-foreground)) 16%, transparent); }
    .ico svg { width: 16px; height: 16px; display: block; }
    .email, .sub, .fetched { margin: 2px 0 0; color: var(--vscode-descriptionForeground); font-size: 13px; }
    .card-top { display: flex; justify-content: space-between; gap: 12px; align-items: flex-start; }
    .pill { flex: none; border-radius: 99px; padding: 4px 8px; background: var(--vscode-badge-background); color: var(--vscode-badge-foreground); font-size: 12px; font-weight: 600; }
    .facts { display: grid; grid-template-columns: repeat(auto-fill, minmax(132px, 1fr)); gap: 10px 12px; }
    .fact span, .meter span { display: block; color: var(--vscode-descriptionForeground); font-size: 11px; font-weight: 600; letter-spacing: 0.02em; text-transform: uppercase; }
    .fact strong, .meter strong { display: block; margin-top: 2px; font-size: 14px; font-weight: 600; font-variant-numeric: tabular-nums; letter-spacing: -0.02em; overflow-wrap: anywhere; }
    .fold { border-top: 1px solid var(--vscode-panel-border, rgba(127,127,127,0.28)); min-width: 0; }
    .fold summary { cursor: pointer; padding: 8px 0; }
    .fold summary::-webkit-details-marker { display: none; }
    .fold summary b { font-size: 13px; font-weight: 600; white-space: nowrap; }
    .fold summary .hint { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--vscode-descriptionForeground); font-size: 12px; font-weight: 500; }
    .fold summary .chev { margin-left: auto; width: 8px; height: 8px; border-right: 1.6px solid var(--vscode-descriptionForeground); border-bottom: 1.6px solid var(--vscode-descriptionForeground); transform: rotate(45deg); }
    .fold[open] summary .chev { transform: rotate(-135deg); margin-top: 4px; }
    .fold-body { max-height: 220px; overflow: auto; padding-bottom: 8px; }
    .models { display: flex; flex-direction: column; min-width: 0; }
    .model { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 2px 12px; align-items: baseline; min-width: 0; padding: 6px 0; border-bottom: 1px solid var(--vscode-panel-border, rgba(127,127,127,0.28)); }
    .model > strong { display: flex; align-items: center; gap: 8px; font-size: 13px; font-weight: 600; overflow-wrap: anywhere; }
    .model > strong .ico { width: 22px; height: 22px; }
    .model > span, .desc { grid-column: 1 / -1; color: var(--vscode-descriptionForeground); font-size: 12px; font-weight: 400; overflow-wrap: anywhere; }
    .desc strong { display: inline; font-weight: 600; color: var(--vscode-foreground); }
    .desc em { font-style: italic; }
    .model .model-use { grid-column: 2; grid-row: 1; color: var(--vscode-foreground); white-space: nowrap; }
    .meter { min-width: 0; }
    .meters { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
    .meter-card { min-width: 0; padding: 10px; border-radius: 10px; background: color-mix(in srgb, var(--vscode-foreground) 6%, transparent); }
    .meter-card.span { grid-column: 1 / -1; }
    .meter-head { display: flex; justify-content: space-between; gap: 8px; align-items: baseline; }
    .meter-head span { color: var(--vscode-descriptionForeground); font-size: 11px; font-weight: 600; letter-spacing: 0.04em; text-transform: uppercase; }
    .meter-head strong { font-size: 16px; font-weight: 600; font-variant-numeric: tabular-nums; letter-spacing: -0.02em; }
    .meter-card p { margin: 6px 0 0; color: var(--vscode-descriptionForeground); font-size: 12px; }
    .gauge { display: flex; flex-direction: column; gap: 4px; margin-top: 8px; }
    @media (max-width: 760px) { .meters { grid-template-columns: 1fr; } }
    .track { display: flex; position: relative; width: 100%; height: 10px; border-radius: 99px; background: color-mix(in srgb, var(--vscode-foreground) 12%, transparent); overflow: hidden; }
    .track.slim { height: 8px; }
    .account-use { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
    .track i { display: block; flex: none; height: 100%; width: 0; background: var(--vscode-progressBar-background, var(--vscode-button-background)); }
    .track i.watch, .swatch i.watch { background: #c9a227; }
    .track i.warn, .swatch i.warn { background: var(--vscode-editorWarning-foreground, #c47b2b); }
    .track i.hot, .swatch i.hot { background: var(--vscode-errorForeground, #e5534b); }
    .track i.bonus, .swatch i.bonus { background: #8b7cf7; }
    .legend { display: flex; flex-wrap: wrap; gap: 14px; margin-top: 8px; color: var(--vscode-foreground); font-size: 12px; }
    .swatch { display: inline-flex; align-items: center; gap: 6px; }
    .swatch i { width: 14px; height: 8px; border-radius: 99px; background: var(--vscode-progressBar-background, var(--vscode-button-background)); }
    .scale { position: relative; height: 16px; }
    .scale span { position: absolute; top: 0; transform: translateX(-50%); line-height: 16px; font-size: 10px; font-weight: 600; color: var(--vscode-descriptionForeground); }
    .scale span.hit { color: var(--vscode-foreground); }
    .legend .total { color: var(--vscode-foreground); font-weight: 600; font-variant-numeric: tabular-nums; }
    .hero > .summary { display: block; margin: 0; }
    .level { margin-left: auto; text-align: right; }
    .level strong { font-size: 22px; font-weight: 600; letter-spacing: -0.03em; }
    .split { display: flex; gap: 16px; color: var(--vscode-descriptionForeground); font-size: 13px; font-variant-numeric: tabular-nums; }
    .card-actions { display: flex; flex-direction: column; gap: 8px; margin-top: auto; padding-top: 12px; border-top: 1px solid var(--vscode-panel-border, rgba(127,127,127,0.28)); }
    .card .card-actions { padding-top: 8px; }
    .secondary { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
    .months { display: flex; flex-wrap: wrap; gap: 8px; margin: 0; }
    .months span { padding: 6px 8px; border-radius: 8px; background: var(--vscode-input-background); color: var(--vscode-descriptionForeground); font-size: 12px; }
    .months strong { color: var(--vscode-foreground); font-weight: 600; font-variant-numeric: tabular-nums; }
    .day-table { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
    .day-row { display: grid; grid-template-columns: 4.75rem 5.5rem minmax(0, 1fr); gap: 10px; align-items: center; font-size: 12px; min-width: 0; }
    .day-row span { color: var(--vscode-descriptionForeground); }
    .day-row strong { font-variant-numeric: tabular-nums; }
    .day { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
    .day-models { margin: 0; color: var(--vscode-descriptionForeground); font-size: 12px; overflow-wrap: anywhere; }
    .bar { height: 8px; border-radius: 99px; background: color-mix(in srgb, var(--vscode-foreground) 12%, transparent); overflow: hidden; }
    .bar i { display: block; height: 100%; width: 0; border-radius: inherit; background: var(--vscode-progressBar-background, var(--vscode-button-background)); }
    .tabs { display: flex; gap: 8px; margin: 0 0 16px; }
    .tab.on { background: var(--vscode-button-background); color: var(--vscode-button-foreground); }
    #accounts-view[hidden], #models-view[hidden], #pick-path[hidden], #ask-box[hidden], #smart-note[hidden], #purpose-panel[hidden], #sort-panel[hidden] { display: none; }
    #models-view { display: flex; flex-direction: column; gap: 12px; }
    .studio {
      display: flex;
      justify-content: space-between;
      gap: 16px;
      align-items: center;
      padding: 14px 16px;
      border-radius: 16px;
      border: 1px solid var(--vscode-panel-border, rgba(127,127,127,0.35));
      background:
        linear-gradient(135deg, color-mix(in srgb, var(--vscode-button-background) 18%, transparent), transparent 55%),
        color-mix(in srgb, var(--vscode-foreground) 4%, transparent);
    }
    .studio-copy { min-width: 0; }
    .studio-copy .summary { margin-top: 4px; max-width: 46rem; }
    .segment { display: inline-flex; flex: none; padding: 3px; gap: 2px; border-radius: 12px; background: color-mix(in srgb, var(--vscode-foreground) 8%, transparent); }
    .segment button { height: 30px; border: 0; border-radius: 9px; background: transparent; }
    .segment button.on { background: var(--vscode-button-background); color: var(--vscode-button-foreground); }
    .path-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
    .path-grid button {
      height: auto;
      white-space: normal;
      text-align: left;
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 4px;
      padding: 12px 14px;
      border-radius: 14px;
      border: 1px solid var(--vscode-panel-border, rgba(127,127,127,0.35));
      background: color-mix(in srgb, var(--vscode-foreground) 4%, transparent);
    }
    .path-grid button strong { font-size: 13px; font-weight: 600; }
    .path-grid button span { color: var(--vscode-descriptionForeground); font-size: 12px; font-weight: 400; line-height: 1.35; }
    .path-grid button.on { border-color: var(--vscode-focusBorder); background: color-mix(in srgb, var(--vscode-focusBorder) 14%, transparent); color: var(--vscode-foreground); }
    #ask-box {
      display: grid;
      grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.4fr) minmax(0, 0.8fr);
      gap: 14px 16px;
      padding: 14px;
      border-radius: 16px;
      border: 1px solid var(--vscode-panel-border, rgba(127,127,127,0.35));
      background: color-mix(in srgb, var(--vscode-foreground) 4%, transparent);
    }
    #ask-box .kicker { margin: 0 0 8px; }
    .ask-actions { grid-column: 1 / -1; display: flex; align-items: center; gap: 12px; min-width: 0; }
    .ask-actions .summary { min-width: 0; }
    .catalog { display: flex; flex-direction: column; gap: 10px; }
    .catalog-bar { display: flex; align-items: center; gap: 12px; }
    .purpose-menu { position: relative; flex: none; }
    .purpose-menu > button.on { background: var(--vscode-button-background); color: var(--vscode-button-foreground); }
    .purpose-panel {
      position: absolute;
      z-index: 20;
      top: calc(100% + 6px);
      right: 0;
      width: 220px;
      max-height: 320px;
      overflow: auto;
      display: flex;
      flex-direction: column;
      gap: 6px;
      padding: 10px;
      border-radius: 12px;
      border: 1px solid var(--vscode-panel-border, rgba(127,127,127,0.35));
      background: var(--vscode-editor-background);
      box-shadow: 0 10px 28px rgba(0, 0, 0, 0.18);
    }
    .sort-option { width: 100%; text-align: left; }
    .sort-option.on { background: var(--vscode-button-background); color: var(--vscode-button-foreground); }
    .purpose-option { display: flex; align-items: center; gap: 8px; font-size: 13px; font-weight: 500; cursor: pointer; }
    .purpose-option input { margin: 0; }
    .rating { display: flex; align-items: center; gap: 6px; min-width: 0; min-height: 16px; }
    .rating-label { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--vscode-descriptionForeground); font-size: 11px; font-weight: 600; }
    .stars { display: inline-flex; flex: none; gap: 1px; }
    .stars i { font-style: normal; font-size: 12px; line-height: 1; color: color-mix(in srgb, var(--vscode-foreground) 28%, transparent); }
    .stars i.on { color: #c9a227; }
    .catalog-bar .summary { flex: none; }
    #model-search { flex: 1; height: 36px; border-radius: 12px; border: 1px solid var(--vscode-input-border, transparent); background: var(--vscode-input-background); color: var(--vscode-input-foreground); padding: 0 12px; font: inherit; }
    .filters { display: flex; flex-wrap: wrap; gap: 6px; }
    .filters button { display: inline-flex; align-items: center; gap: 6px; height: 28px; padding: 0 10px; font-size: 12px; border-radius: 99px; }
    .filters button.on { background: var(--vscode-button-background); color: var(--vscode-button-foreground); }
    .swatch-dot { width: 7px; height: 7px; border-radius: 99px; background: currentColor; }
    .swatch-dot.used { background: #2f8f6b; }
    .swatch-dot.selected { background: #3d7ea6; }
    .swatch-dot.design { background: #7c5cbf; }
    .swatch-dot.code { background: #2b6cb0; }
    .swatch-dot.test { background: #0f766e; }
    .swatch-dot.review { background: #c47b2b; }
    .swatch-dot.debug { background: #b4534a; }
    .swatch-dot.plan { background: #6d5bd0; }
    .swatch-dot.refactor { background: #0e7490; }
    .swatch-dot.docs { background: #4b5563; }
    .swatch-dot.thinking { background: #7c3aed; }
    .swatch-dot.images { background: #be185d; }
    .swatch-dot.chat { background: #0369a1; }
    #model-board { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 12px; padding: 2px; align-items: start; overflow: visible; }
    .pick-tools { display: flex; flex-wrap: wrap; gap: 8px; margin: 0; }
    button.choice { width: auto; height: 30px; margin-top: 0; padding: 0 12px; font-size: 12px; }
    .picked-row { display: flex; flex-wrap: nowrap; gap: 6px; align-items: center; height: 44px; min-height: 44px; margin: 0; padding: 0 10px; overflow-x: auto; border-radius: 14px; background: color-mix(in srgb, var(--vscode-foreground) 5%, transparent); }
    .picked-row .shelf-label { flex: none; margin-right: 4px; font-size: 11px; font-weight: 700; letter-spacing: 0.05em; text-transform: uppercase; color: var(--vscode-descriptionForeground); }
    .picked-row button { flex: none; display: inline-flex; align-items: center; gap: 6px; height: 28px; margin: 0; border-radius: 99px; }
    .picked-row button .x { color: var(--vscode-descriptionForeground); font-weight: 500; }
    #models-view .model-card { display: flex; flex-direction: column; gap: 10px; padding: 12px; border-radius: 16px; }
    #models-view .model-card[data-pick] { cursor: pointer; }
    #models-view .model-card[data-pick]:hover { background: color-mix(in srgb, var(--vscode-foreground) 9%, transparent); }
    #models-view .model-card.picked:hover { background: color-mix(in srgb, var(--vscode-focusBorder) 20%, transparent); }
    #models-view .face { display: flex; gap: 10px; align-items: flex-start; min-width: 0; }
    #models-view .mark { flex: none; width: 34px; height: 34px; display: grid; place-items: center; border-radius: 11px; color: #fff; font-size: 14px; font-weight: 700; background: #2b6cb0; }
    #models-view .mark.picked { box-shadow: inset 0 0 0 2px rgba(255,255,255,0.88); }
    #models-view .mark.design { background: #7c5cbf; }
    #models-view .mark.code { background: #2b6cb0; }
    #models-view .mark.test { background: #0f766e; }
    #models-view .mark.review { background: #c47b2b; }
    #models-view .mark.debug { background: #b4534a; }
    #models-view .mark.plan { background: #6d5bd0; }
    #models-view .mark.refactor { background: #0e7490; }
    #models-view .mark.docs { background: #4b5563; }
    #models-view .mark.thinking { background: #7c3aed; }
    #models-view .mark.images { background: #be185d; }
    #models-view .mark.chat { background: #0369a1; }
    #models-view .copy { min-width: 0; flex: 1; display: flex; flex-direction: column; gap: 4px; }
    #models-view .copy strong { display: block; font-size: 14px; font-weight: 600; letter-spacing: -0.02em; line-height: 1.25; overflow-wrap: anywhere; }
    #models-view .model-card .spend { margin-top: 3px; }
    #models-view .model-card .desc { display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
    .model-card.picked { border-color: var(--vscode-focusBorder); background: color-mix(in srgb, var(--vscode-focusBorder) 14%, transparent); }
    .badges { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 0; }
    @media (max-width: 760px) {
      .studio, .catalog-bar, .ask-actions { flex-direction: column; align-items: stretch; }
      .path-grid, #ask-box { grid-template-columns: 1fr; }
    }
    .badge { padding: 2px 6px; border-radius: 99px; font-size: 10px; font-weight: 700; letter-spacing: 0.03em; text-transform: uppercase; color: #fff; }
    .badge.used { background: #2f8f6b; }
    .badge.available { background: #5c6770; }
    .badge.selected { background: #3d7ea6; }
    .badge.design { background: #7c5cbf; }
    .badge.code { background: #2b6cb0; }
    .badge.test { background: #0f766e; }
    .badge.review { background: #c47b2b; }
    .badge.debug { background: #b4534a; }
    .badge.plan { background: #6d5bd0; }
    .badge.refactor { background: #0e7490; }
    .badge.docs { background: #4b5563; }
    .badge.thinking { background: #7c3aed; }
    .badge.images { background: #be185d; }
    .badge.chat { background: #0369a1; }
    #room-section { margin: 0 0 16px; }
    #room-section[hidden] { display: none; }
    #room { display: flex; gap: 8px; overflow-x: auto; }
    .room-card {
      flex: 0 0 200px;
      display: flex;
      flex-direction: column;
      gap: 6px;
      padding: 12px;
      border: 1px solid var(--vscode-panel-border, rgba(127,127,127,0.35));
      border-radius: 12px;
    }
    .room-card strong { font-size: 18px; font-variant-numeric: tabular-nums; letter-spacing: -0.02em; }
    .room-card .pill { align-self: flex-start; }
    #others { display: grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap: 8px; align-items: stretch; }
    .error { margin: 0; color: var(--vscode-errorForeground); font-size: 13px; }
    .empty { color: var(--vscode-descriptionForeground); font-size: 13px; }
  </style>
</head>
<body>
  <header>
    <div>
      <p class="kicker">Inside Cursor</p>
      <h1>Cursor Account Switcher and Usage</h1>
    </div>
    <div class="actions">
      <button id="add" class="primary" type="button">Add account</button>
      <button id="refresh" type="button">Refresh</button>
    </div>
  </header>
  <p id="notice" hidden></p>
  <nav class="tabs">
    <button id="tab-accounts" class="tab on" type="button" data-tab="accounts">Accounts</button>
    <button id="tab-models" class="tab" type="button" data-tab="models">Models</button>
  </nav>
  <div id="accounts-view">
    <section id="using" class="using"></section>
    <section id="room-section" hidden>
      <h3>Room left</h3>
      <div id="room"></div>
    </section>
    <h3>Switch to</h3>
    <div id="others"></div>
  </div>
  <div id="models-view" hidden>
    <div class="studio">
      <div class="studio-copy">
        <p class="kicker">Models</p>
        <p id="mode-note" class="summary"></p>
      </div>
      <div id="model-mode" class="segment">
        <button type="button" data-mode="auto">Auto</button>
        <button type="button" data-mode="manual">Manual</button>
      </div>
    </div>
    <div id="pick-path" class="path-grid" hidden>
      <button type="button" data-path="ask">
        <strong>Ask about this work</strong>
        <span>Choose the project types and the work, then save a short list.</span>
      </button>
      <button type="button" data-path="choose">
        <strong>I'll choose</strong>
        <span>Click the models you want. The shortlist stays above the grid.</span>
      </button>
    </div>
    <div id="ask-box" hidden>
      <div>
        <p class="kicker">Project types</p>
        <div id="ask-project" class="filters"></div>
      </div>
      <div>
        <p class="kicker">Your work</p>
        <div id="ask-work" class="filters"></div>
      </div>
      <div>
        <p class="kicker">How hard</p>
        <div id="ask-depth" class="filters"></div>
      </div>
      <div class="ask-actions">
        <button id="smart-pick" class="primary choice" type="button">Pick models for this</button>
        <p id="smart-note" class="summary"></p>
      </div>
    </div>
    <div class="catalog">
      <div class="catalog-bar">
        <input id="model-search" type="search" placeholder="Search models" />
        <div id="purpose-menu" class="purpose-menu">
          <button id="purpose-toggle" type="button">Overall rating</button>
          <div id="purpose-panel" class="purpose-panel" hidden></div>
        </div>
        <div id="sort-menu" class="purpose-menu">
          <button id="sort-toggle" type="button">Sort</button>
          <div id="sort-panel" class="purpose-panel" hidden></div>
        </div>
        <p id="model-count" class="summary"></p>
      </div>
      <div id="model-filters" class="filters"></div>
      <div id="pick-tools" class="pick-tools">
        <button id="select-shown" class="choice" type="button">Select shown</button>
        <button id="clear-picks" class="choice" type="button">Clear</button>
        <button id="save-picks" class="primary choice" type="button">Save selection</button>
      </div>
      <div id="picked-row" class="picked-row"></div>
      <div id="model-board"></div>
    </div>
  </div>
  <script nonce="${nonce}">
    const vscodeApi = acquireVsCodeApi()
    const using = document.getElementById('using')
    const roomSection = document.getElementById('room-section')
    const room = document.getElementById('room')
    const others = document.getElementById('others')
    const modelGrid = document.getElementById('model-board')
    const pickedRow = document.getElementById('picked-row')
    const modelCount = document.getElementById('model-count')
    const modelSearch = document.getElementById('model-search')
    const purposeMenu = document.getElementById('purpose-menu')
    const purposeToggle = document.getElementById('purpose-toggle')
    const purposePanel = document.getElementById('purpose-panel')
    const sortMenu = document.getElementById('sort-menu')
    const sortToggle = document.getElementById('sort-toggle')
    const sortPanel = document.getElementById('sort-panel')
    const modelFilters = document.getElementById('model-filters')
    const pickTools = document.getElementById('pick-tools')
    const modeNote = document.getElementById('mode-note')
    const pickPathBox = document.getElementById('pick-path')
    const askBox = document.getElementById('ask-box')
    const askProjectBox = document.getElementById('ask-project')
    const askWorkBox = document.getElementById('ask-work')
    const askDepthBox = document.getElementById('ask-depth')
    const smartNoteEl = document.getElementById('smart-note')
    const jobNames = ['Design', 'Code', 'Test', 'Review', 'Debug', 'Plan', 'Refactor', 'Docs', 'Thinking', 'Images', 'Chat']
    const projectChoices = [
      { id: 'app', label: 'App' },
      { id: 'library', label: 'Library' },
      { id: 'data', label: 'Data' },
      { id: 'docs', label: 'Writing' },
      { id: 'design', label: 'Design' },
    ]
    const workChoices = [
      { id: 'code', label: 'New code' },
      { id: 'plan', label: 'Planning' },
      { id: 'debug', label: 'Bugs' },
      { id: 'review', label: 'Review' },
      { id: 'test', label: 'Tests' },
      { id: 'docs', label: 'Docs' },
      { id: 'design', label: 'Interface' },
      { id: 'refactor', label: 'Refactor' },
    ]
    const depthChoices = [
      { id: 'everyday', label: 'Everyday' },
      { id: 'hard', label: 'Needs thinking' },
    ]
    let tab = 'accounts'
    let modelQuery = ''
    let jobFilters = new Set()
    let rateJobs = new Set()
    let purposeOpen = false
    let modelSort = 'used'
    let sortOpen = false
    const sortChoices = [
      { id: 'used', label: 'Used first' },
      { id: 'rating', label: 'Highest rating' },
      { id: 'usage', label: 'Most used' },
      { id: 'name', label: 'Name' },
    ]
    let onlyUsed = false
    let onlySelected = false
    let draftPicks = null
    let draftMode = null
    let pickPath = null
    let askProject = new Set()
    let askWork = new Set()
    let askDepth = 'everyday'
    let smartNote = ''
    let latest = null
    let shownModels = []
    const notice = document.getElementById('notice')
    const refresh = document.getElementById('refresh')
    const add = document.getElementById('add')

    function el(tag, className, text) {
      const node = document.createElement(tag)
      if (className) node.className = className
      if (text != null) node.textContent = text
      return node
    }
    const ICON_PATHS = {
      user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM5 20a7 7 0 0 1 14 0',
      plan: 'M6.5 5h11A2.5 2.5 0 0 1 20 7.5v9a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 16.5v-9A2.5 2.5 0 0 1 6.5 5zM8 10h5M8 14h8',
      price: 'M12 3H5v7l8.5 8.5a2 2 0 0 0 2.8 0l4.2-4.2a2 2 0 0 0 0-2.8L12 3zM8.5 8.5h.01',
      calendar: 'M7 3v3M17 3v3M4 8h16M6 5h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z',
      clock: 'M12 7v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z',
      gauge: 'M5 16a7 7 0 1 1 14 0M12 16l3-4',
      bolt: 'M13 2 4 14h7l-1 8 9-12h-7l1-8z',
      code: 'M8 8 4 12l4 4M16 8l4 4-4 4',
      plus: 'M12 5v14M5 12h14',
      coins: 'M12 6c4 0 7 1.2 7 3s-3 3-7 3-7-1.2-7-3 3-3 7-3zM5 9v4c0 1.8 3 3 7 3s7-1.2 7-3V9M5 13v4c0 1.8 3 3 7 3s7-1.2 7-3v-4',
      gift: 'M4 11h16v9H4zM12 11v9M4 11V8h16v3M12 8c-2 0-3-2-2-3s3 1 2 3c1 0 3-2 2-3s-2 3-2 3',
      wallet: 'M4 7h16v12H4zM4 11h16M16 15h2',
      cpu: 'M9 9h6v6H9zM9 3v3M15 3v3M9 18v3M15 18v3M3 9h3M3 15h3M18 9h3M18 15h3',
      circle: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z',
      layers: 'M12 3l9 5-9 5L3 8l9-5zM3 12l9 5 9-5',
      bars: 'M5 19V10M12 19V5M19 19v-7',
      info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v6M12 8h.01',
    }
    function icon(name) {
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
      svg.setAttribute('viewBox', '0 0 24 24')
      svg.setAttribute('fill', 'none')
      svg.setAttribute('stroke', 'currentColor')
      svg.setAttribute('stroke-width', '1.8')
      svg.setAttribute('stroke-linecap', 'round')
      svg.setAttribute('stroke-linejoin', 'round')
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
      path.setAttribute('d', ICON_PATHS[name] || ICON_PATHS.info)
      svg.append(path)
      const wrap = el('span', 'ico')
      wrap.append(svg)
      return wrap
    }
    function fillWidth(percent) {
      if (percent == null || !Number.isFinite(percent)) return 0
      return Math.max(0, Math.min(100, percent))
    }
    function band(percent) {
      const width = fillWidth(percent)
      if (width >= 90) return 'hot'
      if (width >= 70) return 'warn'
      if (width >= 50) return 'watch'
      return ''
    }
    function gauge(percent, marks, tone) {
      const width = tone === 'amount' ? 100 : fillWidth(percent)
      const wrap = el('div', 'gauge')
      const barTrack = el('div', 'track')
      const bar = document.createElement('i')
      bar.className = tone === 'amount' ? 'bonus' : band(percent)
      bar.style.width = width + '%'
      barTrack.append(bar)
      wrap.append(barTrack)
      if (marks) {
        const scale = el('div', 'scale')
        for (const mark of [50, 70, 90]) {
          const tick = el('span', width >= mark ? 'hit' : '', String(mark))
          tick.style.left = mark + '%'
          scale.append(tick)
        }
        wrap.append(scale)
      }
      return wrap
    }
    function meterCard(label, value, percent, note, options) {
      const card = el('div', options && options.span ? 'meter-card span' : 'meter-card')
      const head = el('div', 'meter-head')
      head.append(el('span', null, label), el('strong', null, value || '—'))
      card.append(head, gauge(percent, !!(options && options.marks), options && options.tone))
      if (note) card.append(el('p', null, note))
      return card
    }
    function grantFact(label, value, detail) {
      const fact = el('div', 'grant-fact')
      fact.append(el('span', 'k', label), el('strong', null, value || '—'))
      if (detail) fact.append(el('p', null, detail))
      return fact
    }
    function shown(value) {
      return Boolean(value) && value !== '—'
    }
    function contractItem(iconName, value) {
      if (!shown(value)) return null
      const item = el('span', 'contract-item', value)
      item.prepend(icon(iconName))
      return item
    }
    function ledgerRow(iconName, label, value) {
      if (!shown(value)) return null
      const row = el('div', 'ledger-row')
      row.append(icon(iconName), el('span', null, label), el('strong', null, value))
      return row
    }
    function useBar(percent, danger) {
      const barTrack = el('div', danger ? 'track' : 'track slim')
      const bar = document.createElement('i')
      bar.className = danger ? band(percent) : ''
      bar.style.width = fillWidth(percent) + '%'
      barTrack.append(bar)
      return barTrack
    }
    function accountUse(account) {
      const meter = el('div', 'account-use')
      const head = el('div', 'meter-head')
      head.append(el('span', null, 'Used'), el('strong', null, account.totalLabel || '—'))
      meter.append(head, useBar(account.quotaPercent, true))
      return meter
    }
    function usageTile(iconName, label, value, percent) {
      const wrap = el('div', 'usage-tile')
      const copy = el('div')
      copy.append(el('span', null, label), el('strong', null, value || '—'), track(percent))
      wrap.append(icon(iconName), copy)
      return wrap
    }
    function actionButton(label, action, id, primary, disabled) {
      const node = el('button', primary ? 'primary' : '', label)
      node.dataset.action = action
      if (id) node.dataset.id = id
      node.disabled = disabled
      return node
    }
    function textButton(label, action, id, disabled) {
      const node = el('button', '', label)
      node.dataset.action = action
      if (id) node.dataset.id = id
      node.disabled = disabled
      return node
    }
    function footer(primary, extras) {
      const actions = el('div', 'card-actions')
      if (primary) actions.append(primary)
      if (extras.length) {
        const row = el('div', 'secondary')
        if (extras.length === 1) row.style.gridTemplateColumns = '1fr'
        for (const button of extras) row.append(button)
        actions.append(row)
      }
      return actions
    }
    function activeStats(account) {
      const block = el('div', 'card-body')
      const loading = account.fetchedAt === 'Loading…'
      const contract = el('div', 'contract')
      const period = shown(account.periodStart) && shown(account.periodEnd) ? account.periodStart + ' – ' + account.periodEnd : ''
      for (const item of [
        contractItem('plan', account.plan),
        contractItem('price', account.price),
        contractItem('info', account.status),
        contractItem('calendar', period),
        contractItem('clock', account.daysLeft),
      ]) {
        if (item) contract.append(item)
      }
      if (contract.childElementCount) block.append(contract)
      block.append(el('p', 'section-label', 'This month'))
      const hero = el('div', 'hero')
      const meters = el('div', 'meters')
      const includedValue = shown(account.includedUsed) && shown(account.includedLimit) ? account.includedUsed + ' of ' + account.includedLimit : account.includedUsed
      const includedNote = fillWidth(account.planFill) >= 100 && shown(account.includedLimit)
        ? 'The ' + account.includedLimit + ' that comes with your plan. You have used all of it.'
        : 'The money that comes with your plan. This shows how much of it you have used.'
      const freeNote = shown(account.bonus) && account.bonus !== '$0.00' ? 'Cursor covered this extra usage for you.' : 'Cursor has not covered any extra usage.'
      const onDemandNote = shown(account.onDemandLimit) ? 'Pay-as-you-go is on, up to ' + account.onDemandLimit + '.' : 'Pay-as-you-go is turned off.'
      meters.append(
        meterCard('Chat', shown(account.totalLabel) ? account.totalLabel : account.blockTitle, account.quotaPercent, account.blockDetail, { marks: true, span: true }),
        meterCard('Plan money', includedValue, account.planFill, includedNote, {}),
        meterCard('Cursor covered', shown(account.bonus) ? account.bonus : '$0.00', null, freeNote, { tone: 'amount' }),
        meterCard('Auto', account.autoLabel, account.autoPercent, 'Auto chooses the model for you. This is how much of your chatting used that.', {}),
        meterCard('API', account.apiLabel, account.apiPercent, 'A model you picked yourself. This is how much of your chatting used one.', {}),
        meterCard('Pay as you go', account.onDemandUsed, account.onDemandPercent, onDemandNote, {}),
      )
      hero.append(meters)
      block.append(hero)
      const models = account.models || []
      const used = models.filter((model) => model.used !== false)
      const unused = models.filter((model) => model.used === false)
      for (const section of usedSections(used)) {
        block.append(el('p', 'section-label', section.label))
        block.append(modelBoard(section.rows))
      }
      if (unused.length) block.append(fold('circle', 'Other models', unused.length, '', chipCloud(unused)))
      if (!models.length) block.append(el('p', 'sub', loading ? 'Loading…' : 'Models were not reported for this account.'))
      if (account.previousSpend) {
        block.append(el('p', 'summary', 'This period ' + (account.currentSpend || '—') + ' · Previous period ' + account.previousSpend))
      }
      if ((account.daily || []).length) {
        block.append(el('p', 'section-label', 'Spend by day'))
        block.append(dayChart(account.daily))
      } else {
        if (loading) block.append(el('p', 'sub', 'Loading…'))
      }
      const fetched = el('p', 'note')
      fetched.append(icon('clock'), el('span', 'note-copy', account.fetchedAt))
      block.append(fetched)
      if (account.error) block.append(el('p', 'error', account.error))
      return block
    }
    function demandLine(account) {
      if (account.onDemandLimit && account.onDemandLimit !== '—') return account.onDemandUsed + ' / ' + account.onDemandLimit
      if (account.onDemandUsed && account.onDemandUsed !== '—') return account.onDemandUsed
      return 'Not set'
    }
    function kpi(label, value) {
      if (!shown(value)) return null
      const node = el('div', 'kpi')
      node.append(el('span', null, label), el('strong', null, value))
      return node
    }
    function mixColumn(label, value, percent) {
      const column = el('div', 'mix-col')
      const shaft = el('div', 'shaft')
      const fill = document.createElement('i')
      const width = percent == null || !Number.isFinite(percent) ? 0 : Math.max(percent > 0 ? 8 : 0, Math.min(100, percent))
      fill.style.height = width + '%'
      shaft.append(fill)
      column.append(shaft, el('strong', null, value || '—'), el('span', null, label))
      return column
    }
    function rateModel(jobs, selected) {
      const unique = []
      for (const job of jobs || []) if (job && unique.indexOf(job) < 0) unique.push(job)
      const wanted = []
      for (const job of selected || []) if (job && wanted.indexOf(job) < 0) wanted.push(job)
      if (!wanted.length) {
        const breadth = unique.length
        const score = breadth >= 3 ? 5 : breadth === 2 ? 4 : breadth === 1 ? 3 : 1
        return { score: score, label: 'Overall' }
      }
      let hits = 0
      for (const job of wanted) if (unique.indexOf(job) >= 0) hits += 1
      let score = 1
      if (hits > 0) {
        const ratio = hits / wanted.length
        score = ratio >= 1 ? 5 : ratio >= 0.75 ? 4 : ratio >= 0.5 ? 3 : 2
      }
      const label = wanted.length <= 2 ? wanted.join(' · ') : hits + ' of ' + wanted.length + ' tasks'
      return { score: score, label: label }
    }
    function ratingRow(jobs) {
      const rating = rateModel(jobs, [...rateJobs])
      const row = el('div', 'rating')
      const stars = el('span', 'stars')
      for (let star = 1; star <= 5; star += 1) stars.append(el('i', star <= rating.score ? 'on' : '', '★'))
      row.append(stars, el('span', 'rating-label', rating.label))
      return row
    }
    function renderPurposeMenu() {
      purposeToggle.textContent = rateJobs.size ? 'Rating for ' + rateJobs.size : 'Overall rating'
      purposeToggle.classList.toggle('on', purposeOpen || rateJobs.size > 0)
      purposePanel.hidden = !purposeOpen
      purposePanel.replaceChildren()
      purposePanel.append(el('p', 'summary', rateJobs.size ? 'Rating is for the tasks you check.' : 'Nothing checked, so cards show an overall rating.'))
      for (const name of jobNames) {
        const label = el('label', 'purpose-option')
        const box = document.createElement('input')
        box.type = 'checkbox'
        box.checked = rateJobs.has(name)
        box.dataset.rate = name
        label.append(box, document.createTextNode(name))
        purposePanel.append(label)
      }
    }
    function sortModels(list) {
      const rows = list.slice()
      if (modelSort === 'name') rows.sort((left, right) => left.model.localeCompare(right.model))
      else if (modelSort === 'rating') {
        rows.sort((left, right) => {
          const rating = rateModel(right.jobs, [...rateJobs]).score - rateModel(left.jobs, [...rateJobs]).score
          return rating || left.model.localeCompare(right.model)
        })
      } else if (modelSort === 'usage') rows.sort((left, right) => (right.share || 0) - (left.share || 0) || left.model.localeCompare(right.model))
      return rows
    }
    function renderSortMenu() {
      const current = sortChoices.find((choice) => choice.id === modelSort) || sortChoices[0]
      sortToggle.textContent = 'Sort · ' + current.label
      sortToggle.classList.toggle('on', sortOpen || modelSort !== 'used')
      sortPanel.hidden = !sortOpen
      sortPanel.replaceChildren()
      for (const choice of sortChoices) {
        const button = el('button', choice.id === modelSort ? 'sort-option on' : 'sort-option', choice.label)
        button.type = 'button'
        button.dataset.sort = choice.id
        sortPanel.append(button)
      }
    }
    function modelBoard(rows) {
      const board = el('div', 'model-board')
      for (const model of rows) {
        const card = el('article', 'model-card')
        card.append(el('strong', null, model.model), ratingRow(model.jobs))
        if (model.detail && model.detail !== 'Used this period') card.append(el('span', 'spend', model.detail))
        card.append(useBar(model.share, false))
        const parts = (model.parts || []).filter((part) => part && part.text && part.text !== 'Used this period')
        const desc = description(parts.length ? parts : [])
        if (desc) card.append(desc)
        board.append(card)
      }
      return board
    }
    function chipCloud(rows) {
      const cloud = el('div', 'cloud')
      for (const model of rows) cloud.append(el('span', null, model.model))
      return cloud
    }
    function dayChart(days) {
      const chart = el('div', 'chart')
      for (const day of days) {
        const column = el('div', 'col')
        const fill = document.createElement('i')
        const share = day.share || 0
        fill.style.height = Math.max(share > 0 ? 8 : 2, share) + '%'
        column.title = day.label + ' ' + day.amount + (day.models ? ' · ' + day.models : '')
        column.append(fill, el('span', null, day.label))
        chart.append(column)
      }
      return chart
    }
    function fold(iconName, title, count, hint, body) {
      const details = document.createElement('details')
      details.className = 'fold'
      const summary = document.createElement('summary')
      summary.append(icon(iconName), el('b', null, title + ' · ' + count), el('span', 'hint', hint), el('i', 'chev'))
      const wrap = el('div', 'fold-body')
      wrap.append(body)
      details.append(summary, wrap)
      return details
    }
    function modelList(rows, iconName) {
      const list = el('div', 'models')
      for (const model of rows) {
        const row = el('div', 'model')
        const name = el('strong', null, model.model)
        name.prepend(icon(iconName))
        row.append(name)
        if (model.detail) row.append(el('span', 'model-use', model.detail))
        const desc = description(model.parts && model.parts.length ? model.parts : [{ kind: 'text', text: model.purpose }])
        if (desc) row.append(desc)
        list.append(row)
      }
      return list
    }
    function description(parts) {
      const node = el('span', 'desc')
      for (const part of parts || []) {
        if (!part || !part.text) continue
        if (part.kind === 'strong') node.append(el('strong', null, part.text))
        else if (part.kind === 'em') node.append(el('em', null, part.text))
        else node.append(document.createTextNode(part.text))
      }
      return node.childNodes.length ? node : null
    }
    function amountLine(amount, percent) {
      const parts = [amount, percent].filter((value) => value && value !== '—')
      return parts.join(' · ') || '—'
    }
    function showTab(next) {
      tab = next
      document.getElementById('accounts-view').hidden = next !== 'accounts'
      document.getElementById('models-view').hidden = next !== 'models'
      for (const button of document.querySelectorAll('[data-tab]')) button.classList.toggle('on', button.dataset.tab === next)
    }
    function activePicks(state) {
      return draftPicks || new Set(state.picks || [])
    }
    function currentMode(state) {
      return draftMode || state.modelMode || 'auto'
    }
    function modelMatches(model, picks) {
      const query = modelQuery.trim().toLowerCase()
      const haystack = (model.model + ' ' + (model.purpose || '') + ' ' + (model.jobs || []).join(' ')).toLowerCase()
      if (query && !haystack.includes(query)) return false
      if (onlyUsed && model.used !== true) return false
      if (onlySelected && !picks.has(model.model)) return false
      if (jobFilters.size === 0) return true
      return (model.jobs || []).some((job) => jobFilters.has(job))
    }
    function badge(text, kind) {
      return el('span', 'badge ' + kind, text)
    }
    function usedSections(rows) {
      const cursor = rows.filter((model) => model.chosen === 'auto')
      const yours = rows.filter((model) => model.chosen === 'user')
      const other = rows.filter((model) => model.chosen !== 'auto' && model.chosen !== 'user')
      if (cursor.length && !yours.length && !other.length) return [{ label: 'Models you used · Cursor chose these', rows: cursor }]
      if (yours.length && !cursor.length && !other.length) return [{ label: 'Models you used · You chose these', rows: yours }]
      const sections = []
      if (cursor.length) sections.push({ label: 'Cursor chose these', rows: cursor })
      if (yours.length) sections.push({ label: 'You chose these', rows: yours })
      if (other.length) sections.push({ label: 'Models you used', rows: other })
      return sections
    }
    function filterChip(label, on, kind) {
      const button = el('button', on ? 'on' : '')
      button.type = 'button'
      button.append(el('i', 'swatch-dot ' + kind), document.createTextNode(label))
      return button
    }
    function askChips(container, kind, options, selected) {
      container.replaceChildren()
      for (const option of options) {
        const on = kind === 'depth' ? selected === option.id : selected.has(option.id)
        const button = el('button', on ? 'on' : '', option.label)
        button.type = 'button'
        button.dataset.ask = kind
        button.dataset.value = option.id
        container.append(button)
      }
    }
    function renderModels(state) {
      renderPurposeMenu()
      renderSortMenu()
      const manual = currentMode(state) === 'manual'
      const asking = manual && pickPath === 'ask'
      const picks = activePicks(state)
      const current = (state.accounts || []).find((account) => account.active) || null
      const models = current ? current.models || [] : []
      for (const button of document.querySelectorAll('[data-mode]')) button.classList.toggle('on', button.dataset.mode === (manual ? 'manual' : 'auto'))
      for (const button of document.querySelectorAll('[data-path]')) button.classList.toggle('on', button.dataset.path === pickPath)
      modeNote.textContent = !manual
        ? 'Cursor chooses the model for each chat.'
        : asking
          ? 'Choose every kind of project this is. You can still change the cards before you save.'
          : pickPath === 'choose'
            ? 'Click the models you want, then save.'
            : 'Answer a few questions about the project, or choose the models yourself.'
      pickPathBox.hidden = !manual
      askBox.hidden = !asking
      smartNoteEl.textContent = smartNote
      smartNoteEl.hidden = !smartNote
      if (asking) {
        askChips(askProjectBox, 'project', projectChoices, askProject)
        askChips(askWorkBox, 'work', workChoices, askWork)
        askChips(askDepthBox, 'depth', depthChoices, askDepth)
      }
      pickTools.hidden = !manual
      pickedRow.hidden = !manual
      modelFilters.replaceChildren()
      const usedButton = filterChip('Used', onlyUsed, 'used')
      usedButton.dataset.flag = 'used'
      const selectedButton = filterChip('Selected', onlySelected, 'selected')
      selectedButton.dataset.flag = 'selected'
      modelFilters.append(usedButton, selectedButton)
      for (const name of jobNames) {
        const button = filterChip(name, jobFilters.has(name), name.toLowerCase())
        button.dataset.job = name
        modelFilters.append(button)
      }
      if (document.activeElement !== modelSearch) modelSearch.value = modelQuery
      const scrollY = window.scrollY
      pickedRow.replaceChildren()
      pickedRow.append(el('span', 'shelf-label', 'Shortlist'))
      if (picks.size === 0) pickedRow.append(el('span', 'empty', 'Nothing selected'))
      for (const name of picks) {
        const chip = el('button')
        chip.type = 'button'
        chip.dataset.unpick = name
        chip.append(document.createTextNode(name), el('span', 'x', '×'))
        pickedRow.append(chip)
      }
      modelGrid.replaceChildren()
      if (!current) {
        shownModels = []
        modelCount.textContent = 'Sign in to see this account’s models.'
        return
      }
      const visible = sortModels(models.filter((model) => modelMatches(model, picks)))
      shownModels = visible
      const usedCount = models.filter((model) => model.used === true).length
      modelCount.textContent = visible.length + ' shown · ' + models.length + ' models · ' + usedCount + ' used' + (manual ? ' · ' + picks.size + ' selected' : '')
      if (!visible.length) {
        modelGrid.append(el('p', 'empty', 'No models match.'))
        return
      }
      for (const model of visible) {
        const selected = manual && picks.has(model.model)
        const tone = ((model.jobs || [])[0] || 'code').toLowerCase()
        const card = el('article', selected ? 'model-card picked' : 'model-card')
        if (manual) card.dataset.pick = model.model
        const face = el('div', 'face')
        const mark = el('span', selected ? 'mark picked ' + tone : 'mark ' + tone, selected ? '✓' : ((model.jobs || ['M'])[0] || 'M').slice(0, 1))
        const copy = el('div', 'copy')
        copy.append(el('strong', null, model.model), ratingRow(model.jobs))
        if (model.used && model.detail) copy.append(el('span', 'spend', model.detail))
        const desc = description(model.parts && model.parts.length ? model.parts : [{ kind: 'text', text: model.purpose }])
        if (desc) copy.append(desc)
        face.append(mark, copy)
        const marks = el('div', 'badges')
        marks.append(badge(model.used ? 'Used' : 'Available', model.used ? 'used' : 'available'))
        for (const job of model.jobs || []) marks.append(badge(job, job.toLowerCase()))
        card.append(face, useBar(model.share, false), marks)
        modelGrid.append(card)
      }
      window.scrollTo(0, scrollY)
    }
    function render(state) {
      latest = state
      notice.hidden = !state.notice
      notice.textContent = state.notice || ''
      refresh.disabled = !!state.busy
      add.disabled = !!state.busy
      refresh.textContent = state.busy ? 'Refreshing…' : 'Refresh'
      const current = (state.accounts || []).find((account) => account.active) || null
      const rest = (state.accounts || []).filter((account) => !account.active)
      renderRoom(state)
      using.replaceChildren()
      if (!current) {
        using.append(el('h2', null, state.loggedIn ? (state.currentEmail || 'Signed in') : 'Not signed in'))
        using.append(el('p', 'email', state.loggedIn ? state.currentPlan : 'Sign in to Cursor, then add that account.'))
      } else {
        const title = el('div')
        title.append(el('h2', null, current.label), el('p', 'email', current.email))
        if (current.name) title.append(el('p', 'sub', current.name))
        const who = el('div', 'who')
        who.append(icon('user'), title)
        const busy = !!state.busy
        const side = el('div', 'head-actions')
        side.append(el('span', 'pill', 'In use'))
        if (current.saved) {
          const links = el('div', 'quiet')
          links.append(textButton('Rename', 'rename', current.id, busy), textButton('Remove', 'remove', current.id, busy))
          side.append(links)
        }
        const identity = el('div', 'identity')
        identity.append(who, side)
        using.append(identity, activeStats(current))
        if (!current.saved) using.append(footer(actionButton('Save this account', 'save', '', true, busy), []))
      }
      others.replaceChildren()
      if (!rest.length) {
        others.append(el('p', 'empty', 'No other accounts yet. Add one to switch.'))
        renderModels(state)
        return
      }
      for (const account of rest) {
        const card = el('article', 'card')
        const busy = !!state.busy
        const title = el('div')
        title.append(el('h2', null, account.label), el('p', 'email', account.email))
        card.append(title, accountUse(account), el('p', 'summary', account.plan + ' · ends ' + account.periodEnd))
        if (account.saved) {
          const row = el('div', 'card-row')
          const links = el('div', 'quiet')
          links.append(textButton('Rename', 'rename', account.id, busy), textButton('Remove', 'remove', account.id, busy))
          row.append(links, actionButton('Switch', 'switch', account.id, true, busy))
          card.append(row)
        }
        others.append(card)
      }
      renderModels(state)
    }
    function renderRoom(state) {
      const cards = state.room || []
      if (!cards.length) {
        roomSection.hidden = true
        room.replaceChildren()
        return
      }
      roomSection.hidden = false
      room.replaceChildren()
      const busy = !!state.busy
      for (const account of cards) {
        const card = el('article', 'room-card')
        card.append(el('span', null, account.label), el('strong', null, account.remainingLabel))
        card.append(el('p', 'summary', (account.usedLabel || '—') + ' used'))
        if (account.active) card.append(el('span', 'pill', 'In use'))
        else card.append(actionButton('Switch', 'switch', account.id, true, busy))
        room.append(card)
      }
    }
    document.body.addEventListener('click', (event) => {
      const target = event.target
      let menusChanged = false
      if (purposeOpen && purposeMenu && target && purposeMenu.contains && !purposeMenu.contains(target)) {
        purposeOpen = false
        menusChanged = true
      }
      if (sortOpen && sortMenu && target && sortMenu.contains && !sortMenu.contains(target)) {
        sortOpen = false
        menusChanged = true
      }
      if (menusChanged && latest) renderModels(latest)
      const source = target && target.closest ? target : target && target.parentElement
      const button = source && source.closest ? source.closest('button') : null
      if (!button) return
      if (button.id === 'purpose-toggle') {
        purposeOpen = !purposeOpen
        if (purposeOpen) sortOpen = false
        if (latest) renderModels(latest)
        return
      }
      if (button.id === 'sort-toggle') {
        sortOpen = !sortOpen
        if (sortOpen) purposeOpen = false
        if (latest) renderModels(latest)
        return
      }
      if (button.dataset.sort && latest) {
        modelSort = button.dataset.sort
        sortOpen = false
        renderModels(latest)
        return
      }
      if (button.dataset.mode === 'auto') {
        draftMode = 'auto'
        vscodeApi.postMessage({ type: 'model-mode', id: 'auto' })
        if (latest) renderModels(latest)
        return
      }
      if (button.dataset.mode === 'manual') {
        draftMode = 'manual'
        if (latest) renderModels(latest)
        return
      }
      if (button.dataset.path && latest) {
        pickPath = button.dataset.path
        renderModels(latest)
        return
      }
      if (button.dataset.ask && latest) {
        const value = button.dataset.value || ''
        if (button.dataset.ask === 'depth') askDepth = value
        else if (button.dataset.ask === 'project' || button.dataset.ask === 'work') {
          const bag = button.dataset.ask === 'project' ? askProject : askWork
          if (bag.has(value)) bag.delete(value)
          else bag.add(value)
        }
        renderModels(latest)
        return
      }
      if (button.id === 'smart-pick') {
        vscodeApi.postMessage({ type: 'smart-pick', answers: { project: [...askProject], work: [...askWork], depth: askDepth } })
        return
      }
      if (button.dataset.tab) {
        showTab(button.dataset.tab)
        return
      }
      if (button.dataset.flag && latest) {
        if (button.dataset.flag === 'used') onlyUsed = !onlyUsed
        if (button.dataset.flag === 'selected') onlySelected = !onlySelected
        renderModels(latest)
        return
      }
      if (button.dataset.job && latest) {
        if (jobFilters.has(button.dataset.job)) jobFilters.delete(button.dataset.job)
        else jobFilters.add(button.dataset.job)
        renderModels(latest)
        return
      }
      if (button.id === 'select-shown' && latest) {
        const next = new Set(activePicks(latest))
        for (const model of shownModels) next.add(model.model)
        draftPicks = next
        renderModels(latest)
        return
      }
      if (button.dataset.unpick && latest) {
        const next = new Set(activePicks(latest))
        next.delete(button.dataset.unpick)
        draftPicks = next
        renderModels(latest)
        return
      }
      if (button.id === 'clear-picks' && latest) {
        draftPicks = new Set()
        renderModels(latest)
        return
      }
      if (button.id === 'save-picks' && latest) {
        vscodeApi.postMessage({ type: 'picks', ids: [...activePicks(latest)] })
        return
      }
      if (button.id === 'add' || button.id === 'refresh') {
        vscodeApi.postMessage({ type: button.id === 'add' ? 'add' : 'refresh' })
        return
      }
      if (button.dataset.action) vscodeApi.postMessage({ type: button.dataset.action, id: button.dataset.id })
    })
    modelGrid.addEventListener('click', (event) => {
      const card = event.target && event.target.closest ? event.target.closest('[data-pick]') : null
      if (!card || !latest) return
      const next = new Set(activePicks(latest))
      if (next.has(card.dataset.pick)) next.delete(card.dataset.pick)
      else next.add(card.dataset.pick)
      draftPicks = next
      renderModels(latest)
    })
    purposePanel.addEventListener('change', (event) => {
      const box = event.target
      if (!box || !box.dataset || !box.dataset.rate || !latest) return
      if (box.checked) rateJobs.add(box.dataset.rate)
      else rateJobs.delete(box.dataset.rate)
      render(latest)
    })
    modelSearch.addEventListener('input', () => {
      modelQuery = modelSearch.value
      if (latest) renderModels(latest)
    })
    window.addEventListener('message', (event) => {
      if (event.data && event.data.type === 'suggest') {
        smartNote = event.data.note || ''
        if (event.data.ids && event.data.ids.length) draftPicks = new Set(event.data.ids)
        if (latest) renderModels(latest)
        return
      }
      if (event.data && event.data.type === 'state') {
        const incoming = new Set(event.data.payload.picks || [])
        if (draftPicks && incoming.size === draftPicks.size && [...draftPicks].every((name) => incoming.has(name))) draftPicks = null
        if (draftMode && event.data.payload.modelMode === draftMode) draftMode = null
        render(event.data.payload)
      }
    })
    render(${boot})
    vscodeApi.postMessage({ type: 'ready' })
  </script>
</body>
</html>`
}
