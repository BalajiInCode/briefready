export interface SamplePrompt {
  id: string;
  title: string;
  text: string;
}

// 15 sample client requests matching sample_client_requests.md and answer-keys.md
export const SAMPLE_REQUESTS: SamplePrompt[] = [
  {
    id: "sample-1",
    title: "1. Clothing website (Fairly Clear)",
    text: "Hi, I need a website for my small clothing business. It should have Home, About, Products, and Contact pages. I have product photos and descriptions ready. Please add a WhatsApp button so customers can contact me. I want it completed within 3 weeks, and my budget is around Rs 10,000.",
  },
  {
    id: "sample-2",
    title: "2. Dental clinic website (Vague)",
    text: "We run a local dental clinic and want a website where patients can see our treatments and book appointments. Need it soon. We don't have any text written yet, only a few clinic photos.",
  },
  {
    id: "sample-3",
    title: "3. Candle e-commerce (Hinglish)",
    text: "Bhai ek simple e-commerce website chahiye mere handmade candles ke liye. Payment UPI aur card se hona chahiye. Delivery tracking bhi ho toh accha hai, jaldi bana do.",
  },
  {
    id: "sample-4",
    title: "4. Photography portfolio (Vague)",
    text: "I need an online portfolio website for my photography work. I want it to be clean, creative and easy to use. It should work properly on mobile also. I have some pictures but I am not sure how many sections are needed.",
  },
  {
    id: "sample-5",
    title: "5. Business website ASAP (Very Vague)",
    text: "Make a modern website for my business ASAP.",
  },
  {
    id: "sample-6",
    title: "6. Food delivery Android app (Fairly Clear)",
    text: "Hi, I want a simple food delivery mobile app for Android. Users should be able to browse restaurants, view menus, add food to a cart, and place orders. I need a basic admin panel to manage orders. My budget is Rs 50,000, and I want the first version ready in 2 months.",
  },
  {
    id: "sample-7",
    title: "7. Gym mobile app (Hinglish)",
    text: "Mere gym ke liye ek mobile app banana hai jisme members apna attendance aur workout plan dekh sakein. Trainer bhi updates daal sake. Budget flexible hai par kaam fast chahiye.",
  },
  {
    id: "sample-8",
    title: "8. Auto booking app (Very Vague)",
    text: "Need an app like Uber for local auto booking in my city. Keep it user-friendly.",
  },
  {
    id: "sample-9",
    title: "9. Cafe logo & poster (Vague)",
    text: "Hello, we are starting a new cafe and need a logo and promotional poster. The design should be stylish and eye-catching. We want to use them for Instagram and printing.",
  },
  {
    id: "sample-10",
    title: "10. Coaching poster & post (Hinglish)",
    text: "Ek attractive poster aur Instagram post design chahiye coaching classes ke admission ke liye. Jaldi chahiye.",
  },
  {
    id: "sample-11",
    title: "11. Product launch video edit (Vague)",
    text: "Hi, I have recorded some videos from our recent product launch. I need them edited into a promotional video for social media. Make it engaging and professional. I would like to post it next week.",
  },
  {
    id: "sample-12",
    title: "12. Instagram Reels editing (Hinglish)",
    text: "Need reels editing for my Instagram page. Daily content dalna hai, thoda trendy style chahiye.",
  },
  {
    id: "sample-13",
    title: "13. College tech fest site (Fairly Clear)",
    text: "Our college is organizing a technical fest, and we need a website for event registration. Students should be able to view event details, register using their name, email, and college, and receive a confirmation message. We need an admin dashboard to view registrations. The website should be ready before the fest next month.",
  },
  {
    id: "sample-14",
    title: "14. College club portal (Vague)",
    text: "We want a simple portal for our college club to share notices and event photos. Should be easy for coordinators to update.",
  },
  {
    id: "sample-15",
    title: "15. College fest form (Hinglish)",
    text: "College fest ke liye ek website aur registration form chahiye. Students ko smooth experience milna chahiye.",
  },
];
