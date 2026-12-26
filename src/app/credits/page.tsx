import type { Metadata } from "next";
import { Card } from "@/components/ds";
import { EntryFrame, EntryHeading } from "@/features/entry/EntryFrame";

export const metadata: Metadata = { title: "Mualliflik" };

/**
 * Credits: the attribution CC BY 4.0 asks for the spoken questions and introductions (docs/launch-checklist.md, section 12).
 * The wording is the one recorded next to the audio files (public/audio/speaking/part1/README.md). A plain design-system
 * page: static, no sign-in, no database, no button. Linked quietly from the footer (src/components/SiteFooter.tsx).
 */
export default function CreditsPage() {
  return (
    <EntryFrame back={{ href: "/", label: "Bosh sahifa" }}>
      <EntryHeading>Mualliflik</EntryHeading>
        <Card>
          <h2 className="text-title font-medium tracking-[-0.01em] text-fg">Savollarni o’qiydigan ovoz</h2>
          <p className="mt-2 text-body text-fg">
            CEFRO’dagi savollar va kirish so’zlari{" "}
            <a className="underline underline-offset-2" href="https://github.com/rhasspy/piper" rel="noopener noreferrer">
              Piper
            </a>{" "}
            text-to-speech (MIT litsenziyasi) yordamida, <span className="whitespace-nowrap">en-us-libritts-high</span> ovoz modeli, 6426-so’zlovchi bilan
            yaratilgan. Ular o’z savol matnlarimizdan bir marta, oldindan yaratilgan.
          </p>

          <h2 className="mt-6 text-title font-medium tracking-[-0.01em] text-fg">Mualliflik ko’rsatmasi (CC BY 4.0)</h2>
          <p className="mt-2 text-body text-fg">
            Ovoz modelini Piper loyihasi{" "}
            <a className="underline underline-offset-2" href="http://www.openslr.org/60/" rel="noopener noreferrer">
              LibriTTS corpus
            </a>{" "}
            asosida o’qitgan (mualliflar: Heiga Zen, Viet Dang, Rob Clark, Yu Zhang, Ron J. Weiss, Ye Jia, Zhifeng Chen and Yonghui Wu), litsenziya:{" "}
            <a className="underline underline-offset-2" href="https://creativecommons.org/licenses/by/4.0/" rel="noopener noreferrer">
              CC BY 4.0
            </a>
            .
          </p>
          <p className="mt-2 text-body text-fg">
            O’zgartirishlar: CEFRO’dagi audio shu modeldan yaratilgan va sekinlashtirilgan (tezlik 0.75). Bu korpusning asl
            yozuvlari emas, korpus va model mualliflari CEFRO’ni qo’llab-quvvatlamaydi.
          </p>
        </Card>
    </EntryFrame>
  );
}
