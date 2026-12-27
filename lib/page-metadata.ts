import type { Metadata } from "next"

const socialImage = "/og/og-default.png"

export function pageMetadata({
  path,
  title,
  description,
}: {
  path: string
  title: string
  description: string
}): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      title,
      description,
      url: path,
      images: [{ url: socialImage, width: 1200, height: 630 }],
    },
    twitter: {
      title,
      description,
      images: [socialImage],
    },
  }
}
