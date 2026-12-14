var GameHubTrophyRules = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // <stdin>
  var stdin_exports = {};
  __export(stdin_exports, {
    gradeFor: () => gradeFor,
    levelFor: () => levelFor,
    trophyXP: () => trophyXP
  });

  // src/trophy-ledger.ts
  function gradeFor(percent) {
    if (percent === void 0 || !Number.isFinite(percent) || percent < 0 || percent > 100) return;
    return percent >= 50 ? "Bronze" : percent >= 20 ? "Silver" : "Gold";
  }
  function trophyXP(Platinum, Gold, Silver, Bronze) {
    return Platinum * 300 + Gold * 90 + Silver * 30 + Bronze * 15;
  }
  function levelFor(xp) {
    const bands = [60, 90, 450, 900, 1350, 1800, 2250, 2700, 3150, 3600];
    const ranks = ["Bronze I", "Bronze II", "Bronze III", "Silver I", "Silver II", "Silver III", "Gold I", "Gold II", "Gold III", "Gold III"];
    let level = 1, progress = xp;
    for (let i = 0; i < bands.length; i++) {
      const end = Math.min(999, (i + 1) * 100), cost = bands[i], steps = end - level;
      if (progress < steps * cost) return { level: level + Math.floor(progress / cost), progress: progress % cost, next: cost, rank: ranks[i] };
      progress -= steps * cost;
      level = end;
    }
    return { level: 999, progress: 0, next: 0, rank: "Platinum" };
  }
  return __toCommonJS(stdin_exports);
})();
