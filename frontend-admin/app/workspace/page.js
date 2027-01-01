import WorkspaceClient from "./WorkspaceClient";

export const metadata = {
  title: "Operations Hub",
  description: "Operational tools, Live Orders KDS, Menu Management, and Kitchen Diagnostics for restaurant partners.",
};

export default function WorkspacePage() {
  return <WorkspaceClient />;
}
