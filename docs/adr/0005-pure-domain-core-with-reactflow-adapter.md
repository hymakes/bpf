# Pure domain core with ReactFlow as a rendering adapter

Domain types and all calculation logic live in `src/domain/` with no React or ReactFlow imports; ReactFlow nodes and edges are derived in a thin adapter for display only. This keeps projection, allocation, and planner math unit-testable without rendering a UI and enforces the existing coding standard that math stays out of UI components. The trade-off is an explicit mapping layer between domain state and graph view state.
