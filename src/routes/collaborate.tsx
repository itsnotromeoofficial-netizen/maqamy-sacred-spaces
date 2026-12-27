import { createFileRoute, redirect } from "@tanstack/react-router";

/** Old address of the Ta'awun page. */
export const Route = createFileRoute("/collaborate")({
  beforeLoad: () => { throw redirect({ to: "/taawun", replace: true }); },
});
