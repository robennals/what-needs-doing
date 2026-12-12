import type { Metadata } from "next";
import { DiscussionPage, discussionTitle } from "@/src/ui/comments/DiscussionPage";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ compose?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: await discussionTitle({ kind: "organization", slug: (await params).slug }) };
}

export default async function Page({ params, searchParams }: Props) {
  const [{ slug }, { compose }] = await Promise.all([params, searchParams]);
  return <DiscussionPage target={{ kind: "organization", slug }} compose={compose === "1"} />;
}
