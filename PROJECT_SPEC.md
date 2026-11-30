# Project Spec: Money Map

## Objective
Build a web app that people can use for short-term and long-term financial planning while also learning some personal finance knowledge along the way. Short term planning allows users to view their monthly budget, short-term savings goals (downpayments or large singular purchases), and emergency funds/monthly burn rate. Long term planning allows users to do track when they would be able to retire by projecting asset values using rate of return, inflation, taxes. A user can also view all their income and accounts in an interactive graph.

## User Flow

### Landing page
- Use a neobrutalist layout with grid structure
- Standard hero main page & CTA to use app
- space for video tour of the app
- space for features, reasons to use etc

### Guided Set Up for new users
- Use the Questionnaire component from neobrutalism UI components
- Get information about monthly budget (housing, food, transportation, utilites, subscriptions)
- Get information about any short term savings goals (house, car, etc)
- Get information on what accounts user has (cash, savings, high-yield savings account, investments accounts (401k, HSA, brokerage, ROTH IRA))
- Allow users to skip any questions

### Dashboard
- Show rating for short term and long term planning
- Show a list of tasks like filling out necessary values
- Show the budget broken into categories in the donut graph
- Allow any values to be editted as well
- Allow users to navigate to account map view

### Long Term Planner
- Based on desired retirement age and retirement yearly income, show the graph based on a rate of return and where x-axis is age and year, and y-axis is investment portfolio

### Account Map View
- Shows a directed graph of users income and accounts
- Each node is an account or income (which is a special node) and displays value amount, account name, and rate of return.
- Each edge is a monthly transfer and carries an amount transferred
- Projection simulates a year into the future based on the transfer amounts and rate of return. Ask me more about this when you read this

## Additional Features
- export data into a JSON file of the user data and allow user to upload file to populate data
- sends text/email monthly to have user check-in

## Tech Stack
- React 18, Vite, TypeScript, TailwindCSS
- Neobrutalism UI components, https://www.neobrutalism.dev/docs
- ReactFlow for account map view, https://reactflow.dev/learn
- Use browser localStorage for now

## Coding Standards
- Use existing components and Neobrutalism UI components when able
- Components should have a single responsibility
- Keep any math or computing logic out of UI components
- Use Tailwind CSS instead of CSS files

## Project Structure
- `src/` – Application source code
- `tests/` – Unit and integration tests
- `docs/` – Documentation

## Boundaries
- Always: Run tests before commits, follow naming conventions
- Ask first: Database schema changes, adding dependencies
- Never: Commit secrets, edit node_modules/
