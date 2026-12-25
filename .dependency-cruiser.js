const feature = "^(client|server)/src/features/([^/]+)/";
const featureIndex = "^[^/]+/src/features/[^/]+/index\\.ts$";

// The files that put the app together, and the tests that run all of it
const appLevel = [
  "^client/src/(App|App\\.test|main)\\.tsx$",
  "^client/src/pages/",
  "^server/src/(app|index)\\.ts$",
  "^server/tests/",
];

/** @type {import("dependency-cruiser").IConfiguration} */
export default {
  forbidden: [
    {
      name: "feature-only-through-index",
      comment:
        "Import the other feature's index.ts. If it doesn't export what you need, add it there.",
      severity: "error",
      from: { path: feature },
      to: { path: feature, pathNot: ["^$1/src/features/$2/", featureIndex] },
    },
    {
      name: "feature-only-through-index-from-outside",
      comment:
        "Import the feature's index.ts. If it doesn't export what you need, add it there.",
      severity: "error",
      from: { pathNot: feature },
      to: { path: feature, pathNot: featureIndex },
    },
    {
      name: "shared-code-knows-no-feature",
      comment:
        "Pass what the shared code needs as an argument or prop, or move the code into the feature.",
      severity: "error",
      from: {
        path: "^(client|server|shared)/",
        pathNot: [feature, ...appLevel],
      },
      to: { path: feature },
    },
    {
      name: "client-not-server",
      comment: "Put what both sides need in shared/.",
      severity: "error",
      from: { path: "^(client|shared)/" },
      to: { path: ["^server/", "^@yuyu-loop/server"] },
    },
    {
      name: "server-not-client",
      comment: "Put what both sides need in shared/.",
      severity: "error",
      from: { path: "^(server|shared)/" },
      to: { path: ["^client/", "^@yuyu-loop/client"] },
    },
    {
      name: "no-unresolvable",
      comment:
        "Fix the path or install the package. The rules above can't check an import that isn't found.",
      severity: "error",
      from: {},
      to: { couldNotResolve: true },
    },
  ],
  options: {
    doNotFollow: { path: "node_modules" },
    tsPreCompilationDeps: true, // also checks type-only imports
    tsConfig: { fileName: "client/tsconfig.json" },
    enhancedResolveOptions: {
      extensions: [".ts", ".tsx", ".js"],
      // Finds packages that only offer an "import" version, such as Vite
      exportsFields: ["exports"],
      conditionNames: ["import", "node", "default", "types"],
    },
  },
};
