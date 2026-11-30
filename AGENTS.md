## SchoolPadi frontend demo

- This is a React 19 / TanStack Start application using JSX and JavaScript.
- The authenticated school workspace is a frontend demonstration. Its records live in browser localStorage through `src/lib/demo-data.js`; they are not a backend, database, or security boundary.
- Demo authentication and MFA are implemented in `src/lib/demo-auth.js`, `src/lib/authMfa.js`, and `src/lib/authMfaFlow.js`. They provide interface behavior only and are not production security.
- Preserve the existing route structure, SchoolPadi terminology, role catalog, permissions, responsive layouts, and visual design when making changes.
- Keep demonstration records consistent by using the shared demo-data store rather than adding isolated page fixtures.
- Use the existing npm scripts for build, lint, and authorization helper tests. Do not represent local demo operations as real remote actions.
