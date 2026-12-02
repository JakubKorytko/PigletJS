// Core rules only, so the project needs no dependencies. Run with `npm run lint`.
export default [
  {
    ignores: [
      "docs/**",
      "ide/**",
      "templates/**",
      "node_modules/**",
      // Not valid JavaScript before the server replaces the @Parser markers
      "browser/config.mjs",
      "browser/classes/AppRoot.mjs",
      // Declarations for the editor, nothing in them is used
      "misc/globals.js",
    ],
  },
  {
    files: ["**/*.{js,mjs}"],
    languageOptions: { ecmaVersion: "latest", sourceType: "module" },
    rules: {
      eqeqeq: ["error", "always", { null: "ignore" }],
      "no-unused-vars": [
        "warn",
        {
          args: "none",
          caughtErrors: "none",
          varsIgnorePattern: "^_",
        },
      ],
    },
  },
];
