import type { Metadata } from "next";
import { DiscussionPage, discussionTitle } from "@/src/ui/comments/DiscussionPage";

type Props = { params: Promise<{ slug: string; commentId: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: await discussionTitle({ kind: "organization", slug: (await params).slug }) };
}

/** A deep thread, continued on its own page. */
export default async function Page({ params }: Props) {
  const { slug, commentId } = await params;
  return <DiscussionPage target={{ kind: "organization", slug }} threadRootId={commentId} />;
}
