import { EQUICORD_SITE } from "~/constants";
import { makeCachedJsonFetch } from "~/util/fetch";

export interface Faq {
    question: string;
    answer: string;
    tags: string[];
}

export const fetchFaq = makeCachedJsonFetch<Faq[]>(EQUICORD_SITE + "/faq.json");
