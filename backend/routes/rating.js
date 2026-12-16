import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();

const CLIST_URL = "https://clist.by/api/v4/problem/";
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

export async function syncRatingsFromCLIST() {
  const questions = await prisma.question.findMany({
    where: { rating: -1 },
    select: {
      id: true,
      titleSlug: true,
    },
  });

  const headers = {
    Authorization: `ApiKey ${process.env.CLIST_USERNAME}:${process.env.CLIST_API_KEY}`,
  };

  let updated = 0;

  for (const question of questions) {
    const url = new URL(CLIST_URL);
    url.searchParams.set("resource__regex", "leetcode.com");
    url.searchParams.set("slug", question.titleSlug);
    url.searchParams.set("limit", "1");

    try {
      const response = await fetch(url, { headers });
      if (!response.ok) {
        throw new Error(`CLIST API error: ${response.status}`);
      }

      const data = await response.json();
      const match = data.objects.find(
        problem => problem.slug === question.titleSlug
      );

      if (!match || match.rating == null) continue;
      const rating = Number(match.rating);
      if (!Number.isFinite(rating)) continue;

      await prisma.question.update({
        where: { id: question.id },
        data: { rating: Math.round(rating) },
      });
      updated++;

    } catch (error) {
      console.error(`Failed: ${question.titleSlug}`, error);
    }

    await delay(6000);
  }

  return {
    checked: questions.length,
    updated
  };
}
