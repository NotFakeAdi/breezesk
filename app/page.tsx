import StatusBar from "@/components/StatusBar";
import Shell from "@/components/Shell";
import Whoami from "@/components/Whoami";
import Desks from "@/components/Desks";
import Lore from "@/components/Lore";
import Channel from "@/components/Channel";
import Subscribe from "@/components/Subscribe";

export default function Home() {
  return (
    <>
      <StatusBar />
      <main>
        <Shell />
        <Whoami />
        <Desks />
        <Lore />
        <Channel />
        <Subscribe />
      </main>
    </>
  );
}
