const QUIZZES = [
{
    level: 1, title: "Web Foundations Quiz",
    questions: [
    { q: "What does HTML stand for?", options: ["Hyper Text Markup Language", "High Text Machine Language", "Hyper Transfer Markup Language", "None"], answer: 0 },
    { q: "Which CSS property controls text size?", options: ["font-weight", "text-size", "font-size", "text-style"], answer: 2 },
    { q: "Which keyword declares a variable in modern JS?", options: ["var", "let", "const", "Both let and const"], answer: 3 },
    ]
},
{
    level: 2, title: "JavaScript Deep Dive Quiz",
    questions: [
      { q: "What does async/await do?", options: ["Handles errors", "Handles async operations", "Loops arrays", "None"], answer: 1 },
      { q: "What is a Promise?", options: ["A loop", "An object for async operations", "A function", "A variable"], answer: 1 },
      { q: "What does the fetch API do?", options: ["Fetches HTML", "Makes HTTP requests", "Loops data", "None"], answer: 1 },
    ]
  },
  {
    level: 3, title: "React & Frontend Quiz",
    questions: [
      { q: "What is JSX?", options: ["A database", "JavaScript XML syntax", "A CSS framework", "None"], answer: 1 },
      { q: "Which hook manages state in React?", options: ["useEffect", "useContext", "useState", "useRef"], answer: 2 },
      { q: "What is React Router used for?", options: ["State management", "API calls", "Navigation between pages", "Styling"], answer: 2 },
    ]
  },
  {
    level: 4, title: "Node.js & Backend Quiz",
    questions: [
      { q: "What is Express.js?", options: ["A database", "A frontend framework", "A Node.js web framework", "A CSS library"], answer: 2 },
      { q: "What does JWT stand for?", options: ["Java Web Token", "JSON Web Token", "JavaScript Web Transfer", "None"], answer: 1 },
      { q: "What is MongoDB?", options: ["SQL database", "NoSQL database", "A server", "A frontend tool"], answer: 1 },
    ]
  },
  {
    level: 5, title: "DSA Quiz",
    questions: [
      { q: "What is the time complexity of binary search?", options: ["O(n)", "O(n²)", "O(log n)", "O(1)"], answer: 2 },
      { q: "What data structure uses LIFO?", options: ["Queue", "Stack", "Array", "Graph"], answer: 1 },
      { q: "What is BFS used for?", options: ["Sorting", "Shortest path in graph", "Searching arrays", "None"], answer: 1 },
    ]
  },
  {
    level: 6, title: "Full Stack Projects Quiz",
    questions: [
      { q: "What is Socket.io used for?", options: ["Database queries", "Real-time communication", "Styling", "Testing"], answer: 1 },
      { q: "What does CI/CD stand for?", options: ["Code Integration/Code Deployment", "Continuous Integration/Continuous Deployment", "None", "Both A and B"], answer: 1 },
      { q: "What is a REST API?", options: ["A database", "An architectural style for APIs", "A frontend framework", "None"], answer: 1 },
    ]
  },
  {
    level: 7, title: "Interview Ready Quiz",
    questions: [
      { q: "What is System Design?", options: ["Designing UI", "Designing scalable software architecture", "Writing code", "None"], answer: 1 },
      { q: "What is the STAR method?", options: ["A coding pattern", "Situation Task Action Result for HR", "A design pattern", "None"], answer: 1 },
      { q: "What is load balancing?", options: ["Balancing code", "Distributing traffic across servers", "Managing databases", "None"], answer: 1 },
    ]
  },
];

module.exports = QUIZZES;
