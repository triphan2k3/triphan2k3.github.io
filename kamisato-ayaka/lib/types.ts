export type Cue = {
  start: number;
  end: number;
  text: string;
};

export type VideoInfo = {
  videoId: string;
  title: string;
  author: string;
};

export type Part = {
  index: number;
  start: number;
  end: number;
  text: string;
  wordCount: number;
};

export type PartResult = {
  typed: string;
  accuracy: number;
  correct: number;
  total: number;
  attempts: number;
};
