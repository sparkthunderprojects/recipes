import Link from "next/link";
export default function NotFound() {
  return <><h1>That page isn’t here</h1><p><Link className="link" href="/recipes">Search the recipes</Link> instead.</p></>;
}
