export interface NewsItem {
  id: number;
  src: string;
  time: string;
  category: string;
  title: string;
}

export const newsData: NewsItem[] = [
  { id: 1,  src: "Reuters",    time: "8m",  category: "World",   title: "Climate summit yields surprise pact on shipping emissions"   },
  { id: 2,  src: "Bloomberg",  time: "22m", category: "Markets",  title: "Tech stocks slip as chipmakers warn of softening demand"      },
  { id: 3,  src: "NYT",        time: "1h",  category: "Politics", title: "Mayoral race tightens as third-party candidate surges in polls" },
  { id: 4,  src: "The Verge",  time: "1h",  category: "Tech",     title: "Apple opens visionOS to third-party spatial frameworks"       },
  { id: 5,  src: "AP",         time: "2h",  category: "Sports",   title: "Liberty edge Aces in overtime thriller, take series lead"     },
  { id: 6,  src: "Wired",      time: "2h",  category: "Science",  title: "Astronomers spot oldest known black hole merger"               },
  { id: 7,  src: "FT",         time: "3h",  category: "Business", title: "Container shipping rates climb on Red Sea diversions"          },
  { id: 8,  src: "Guardian",   time: "3h",  category: "Culture",  title: "Cannes opens with a Palme d'Or favorite already emerging"     },
  { id: 9,  src: "WSJ",        time: "4h",  category: "Finance",  title: "Fed minutes signal patience as inflation eases unevenly"      },
  { id: 10, src: "Axios",      time: "5h",  category: "Local",    title: "Brooklyn waterfront greenway breaks ground this fall"          },
  { id: 11, src: "Pitchfork",  time: "5h",  category: "Music",    title: "Big Thief announces surprise B-sides collection"              },
  { id: 12, src: "Eater",      time: "6h",  category: "Food",     title: "Three new bakeries reshape the Crown Heights pastry scene"    },
];
