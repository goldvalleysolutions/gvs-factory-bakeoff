import { Panel } from "@/components/Panel";
import { CreateEventForm } from "@/components/CreateEventForm";

export default function Home() {
  return (
    <>
      <h1 className="hero-title">Plan the meal, not the spreadsheet.</h1>
      <p className="hero-sub">Make a sign-up sheet, share one link, and see who&apos;s bringing what.</p>
      <Panel title="Start a potluck">
        <CreateEventForm />
      </Panel>
    </>
  );
}
