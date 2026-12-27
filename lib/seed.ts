import { State, add, today, now, times, reference } from "./domain";
export function seed(): State {
  const departments = [
    [
      "Cardiology",
      "Heart health, circulation and ongoing cardiovascular care.",
    ],
    ["Neurology", "Specialist care for the brain, spine and nervous system."],
    ["Orthopaedics", "Bone and joint health, mobility and sports injuries."],
    ["Dermatology", "Skin, hair and nail consultations and follow-up care."],
    ["Paediatrics", "Routine check-ups, growth and development for children."],
    ["Ophthalmology", "Eye examinations, vision care and ocular health."],
    ["Dentistry", "Dental examinations, oral hygiene and restorative care."],
    [
      "General Medicine",
      "Routine physicals, preventive health and general consultations.",
    ],
  ].map(([name, description], art) => ({
    name,
    description,
    art,
    id: "dep" + art,
  }));
  const doctors = [
    ["Ananya Rao", "0", "MD, DM Cardiology", "Kannada, Hindi"],
    ["Vikram Mehta", "1", "MD, DM Neurology", "Gujarati, Hindi"],
    ["Priya Menon", "2", "MS Orthopaedics", "Malayalam, Hindi"],
    ["Arjun Singh", "3", "MD Dermatology", "Punjabi, Hindi"],
    ["Suresh Iyer", "4", "MD Paediatrics", "Tamil, Kannada"],
    ["Neha Shah", "5", "MS Ophthalmology", "Gujarati, Marathi"],
    ["Rohan Kapoor", "6", "MDS Endodontics", "Hindi, Punjabi"],
    ["Kavita Nair", "7", "MD Internal Medicine", "Malayalam, Kannada"],
    ["Meera Joshi", "0", "MD, DNB Cardiology", "Hindi, Marathi"],
    ["Raj Malhotra", "7", "MD General Medicine", "Hindi, Bengali"],
    ["Diya Sen", "1", "MD, DM Neurology", "Bengali, Tamil"],
    ["Dev Kumar", "2", "MS Orthopaedics", "Kannada, Telugu"],
  ].map(([name, n, qualification, lang], i) => ({
    id: "d" + i,
    name: "Dr. " + name,
    dept: "dep" + n,
    qualification,
    languages: "English, " + lang,
    photo: i,
    location: "Wing " + (i < 6 ? "A" : "B") + " · Room " + (201 + i),
    fee: [1200, 1500, 900, 800, 750, 650, 600, 500, 1400, 550, 1300, 950][i],
    start: i % 2 ? "10:00" : "09:00",
    end: i % 2 ? "18:00" : "17:00",
    pause: "13:00",
    resume: "14:00",
    active: true,
  }));
  const patients =
    "Aarav Sharma|Aisha Khan|Isha Patel|Kabir Shah|Naina Reddy|Ishan Gupta|Riya Jain|Akash Verma|Maya Nair|Sara Ali|Pavan Rao|Aditi Das|Aryan Kapoor|Ritu Gupta|Irina Gill|Jai Sen|Zara Roy|Rohan Desai|Sia Devi|Rahul Bose|Nitin Paul|Anita Jain|Anil Babu|Sumit Singh|Ali Khan|Shreya Bhat|Leena Modi|Vivaan Joshi|Sonam Rao|Parth Roy"
      .split("|")
      .map((name, i) => ({
        id: "p" + i,
        name,
        email: name.toLowerCase().replace(" ", ".") + "@example.test",
      }));
  const visits: State["visits"] = [];
  for (let n = -7; n <= 12; n++) {
    const day = add(today(), n);
    for (let j = 0; j < (n === 0 ? 24 : 9); j++) {
      const i = (j * 5 + n + 12) % 12,
        d = doctors[i],
        t = times(d)[(j * 3 + n + 14) % 14],
        past = day + " " + t <= now();
      visits.push({
        id: reference(),
        day,
        time: t,
        doctor: d.id,
        patient: "p" + ((j + n * 9 + 90) % 30),
        fee: d.fee,
        status:
          n === 0 && j === 0
            ? "Booked"
            : j === 7
              ? "Cancelled"
              : past
                ? j === 4
                  ? "No-show"
                  : "Completed"
                : n === 0 && j === 5
                  ? "Checked in"
                  : "Booked",
      });
    }
  }
  return {
    version: 1,
    patients,
    visits,
    doctors,
    departments,
    receipts: [],
    sessions: [],
    passwords: {},
  };
}
