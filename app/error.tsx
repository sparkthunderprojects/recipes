"use client";
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return <><h1>The recipes didn’t load</h1><p>Check your connection, then try again.</p><button className="btn" onClick={reset}>Try again</button></>;
}
