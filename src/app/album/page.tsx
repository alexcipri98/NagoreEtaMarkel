import type { Metadata } from "next";
import { AlbumView } from "@/components/album/AlbumView";

export const metadata: Metadata = { title: "Álbum · Nagore & Markel" };

export default function Page() {
  return <AlbumView />;
}
