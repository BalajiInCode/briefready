import { sampleRequest } from "@/mock/sample";

export interface SamplePrompt {
  id: string;
  title: string;
  text: string;
}

// 15 realistic client requests covering vague, partial, and clear inputs
export const SAMPLE_REQUESTS: SamplePrompt[] = [
  {
    id: "candle-shop",
    title: "1. Candle shop website (vague)",
    text: sampleRequest,
  },
  {
    id: "dental-redesign",
    title: "2. Dental clinic redesign",
    text: "Hi, can you make our dental clinic website look more modern and clean? Patients should be able to see our services and book a visit easily.",
  },
  {
    id: "college-fest",
    title: "3. College fest registration",
    text: "We need a simple site for our college tech fest next month. Students should register for events and see the schedule. Keep it attractive and fast.",
  },
  {
    id: "local-bakery",
    title: "4. Local bakery online orders",
    text: "I run a home bakery and want a nice website where customers can browse cakes and place orders. Please finish it soon and keep it cheap.",
  },
  {
    id: "startup-landing",
    title: "5. Startup landing page ASAP",
    text: "Need a professional landing page for my AI study app ASAP. Want a waitlist form, pricing section, and testimonials. Let me know when you can start.",
  },
  {
    id: "gym-booking",
    title: "6. Gym & trainer booking",
    text: "Build a user-friendly website for my fitness studio. People should view membership plans, check class timings, and book a trial session.",
  },
  {
    id: "photo-portfolio",
    title: "7. Photographer portfolio",
    text: "I am a wedding photographer and want a good portfolio website with a gallery, about section, and contact form. Not sure about the exact pages yet.",
  },
  {
    id: "coaching-portal",
    title: "8. Coaching institute portal",
    text: "We need a website for our coaching centre with Home, Courses, Results, and Contact pages. Students should download PDF notes after login.",
  },
  {
    id: "restaurant-menu",
    title: "9. Restaurant menu & tables",
    text: "Looking for a clean website for our family restaurant. Need digital menu, table reservation, and Google Maps location. Want it live before Diwali.",
  },
  {
    id: "saas-dashboard",
    title: "10. SaaS inventory MVP",
    text: "Can you build a simple web app for my shop to track stock, add products, and see daily sales? Needs login for 2 staff members. Budget is tight.",
  },
  {
    id: "ngo-donations",
    title: "11. NGO volunteer & donations",
    text: "Our student NGO wants a better website so people can read about our drives, sign up as volunteers, and donate online.",
  },
  {
    id: "real-estate",
    title: "12. Real estate listings",
    text: "Need a property listing website with search and filters by city and price. I have some photos on Drive. Let's launch within 3 weeks.",
  },
  {
    id: "pet-grooming",
    title: "13. Pet grooming booking",
    text: "Want a cute, modern website for my pet grooming salon. Customers should pick a service and book a weekend slot.",
  },
  {
    id: "repair-tracker",
    title: "14. Mobile repair tracker",
    text: "Build a fast website for my phone repair shop where customers can request a pickup and check repair status using their phone number.",
  },
  {
    id: "clear-brief",
    title: "15. Detailed clear request (edge case)",
    text: "Build a 4-page website (Home, Services, Pricing, Contact) for my accounting firm with a contact form and downloadable fee PDF. I will provide all text, logo, and team photos by Friday. Deadline is 25 December 2026. Budget is $600. Work is done when all 4 pages work on mobile and desktop and the contact form sends emails to my inbox.",
  },
];
