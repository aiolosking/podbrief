import { db } from "@/lib/db";
import { processingJobs, episodes, analysisResults } from "@/lib/db/schema";
import { eq, desc } from "drizzle-orm";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { InputForm } from "@/components/home/input-form";
import { RecentList } from "@/components/home/recent-list";
import { SampleEpisodes } from "@/components/home/sample-episodes";
import { Headphones } from "lucide-react";

export const dynamic = "force-dynamic";

export default function HomePage() {
  const jobRows = db
    .select({
      id: processingJobs.id,
      status: processingJobs.status,
      platform: processingJobs.platform,
      createdAt: processingJobs.createdAt,
      podcastName: episodes.podcastName,
      episodeTitle: episodes.episodeTitle,
      coverUrl: episodes.coverUrl,
      isDemo: analysisResults.isDemo,
    })
    .from(processingJobs)
    .leftJoin(episodes, eq(episodes.jobId, processingJobs.id))
    .leftJoin(analysisResults, eq(analysisResults.episodeId, episodes.id))
    .orderBy(desc(processingJobs.createdAt))
    .limit(25)
    .all();
  const jobs = Array.from(
    jobRows.reduce((unique, row) => {
      const current = unique.get(row.id);
      if (!current || (current.isDemo === null && row.isDemo !== null)) {
        unique.set(row.id, row);
      }
      return unique;
    }, new Map<string, (typeof jobRows)[number]>()).values()
  ).slice(0, 5);

  return (
    <>
      <Header />
      <main className="flex-1 flex flex-col items-center justify-center px-4 py-8 sm:py-16">
        <div className="text-center mb-6 sm:mb-10">
          <div className="flex items-center justify-center gap-2 mb-3">
            <Headphones className="w-8 h-8 text-accent" />
            <h1 className="text-3xl sm:text-4xl font-bold text-foreground">
              PodBrief
            </h1>
          </div>
          <p className="text-lg text-muted">播客速读工作台</p>
          <p className="text-base text-foreground mt-2">
            粘贴一期播客，几分钟读完一小时内容。
          </p>
        </div>

        <InputForm />
        <SampleEpisodes />

        {jobs.length > 0 && (
          <RecentList
            jobs={jobs.map((j) => ({
              ...j,
              createdAt: j.createdAt,
            }))}
          />
        )}
      </main>
      <Footer />
    </>
  );
}
