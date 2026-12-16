import { MissingScreen } from "@/components/status-panels";

export function NotFoundPage() {
  return (
    <MissingScreen title="Nothing lives here">
      <p>The address you opened is not one of MTGPod&rsquo;s screens.</p>
    </MissingScreen>
  );
}
