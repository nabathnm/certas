import frame1 from "../assets/frames/frame-1.png";
import frame4 from "../assets/frames/frame-4.png";
import frame6 from "../assets/frames/frame-6.png";


export interface Package {
  id: string;
  count: 4 | 6;
  frameAsset: string;
}

export const PACKAGES: Package[] = [
  {
    id: "certamen",
    count: 6,
    frameAsset: frame1,
  },
  {
    id: "basic",
    count: 6,
    frameAsset: frame4,
  },
  {
    id: "full",
    count: 6,
    frameAsset: frame6,
  },

];