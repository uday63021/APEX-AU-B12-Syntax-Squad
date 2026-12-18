const path = require("node:path");
const dotenv = require("dotenv");
const bcrypt = require("bcryptjs");

dotenv.config({ path: path.resolve(__dirname, "../.env") });
dotenv.config({ path: path.resolve(__dirname, ".env") });

const prisma = require("./lib/prisma");
const { questionCreateData } = require("./lib/quiz");

const accounts = [
  { name: "QuickQuiz Administrator", email: "admin@quickquiz.local", password: "Admin@12345", role: "ADMIN" },
  { name: "Alex Host", email: "host@quickquiz.local", password: "Host@12345", role: "CREATOR" },
  { name: "Sam Student", email: "student1@quickquiz.local", password: "Student@12345", role: "STUDENT" },
  { name: "Taylor Learner", email: "student2@quickquiz.local", password: "Student@12345", role: "STUDENT" },
];

const mcq = (prompt, options, correctIndex, explanation, difficulty = "MEDIUM", marks = 1) => ({ type: "MCQ", prompt, options, acceptedAnswers: [], correctIndex, marks, difficulty, studyNotes: explanation });
const tf = (prompt, correctIndex, explanation, difficulty = "EASY", marks = 1) => ({ type: "TRUE_FALSE", prompt, options: ["True", "False"], acceptedAnswers: [], correctIndex, marks, difficulty, studyNotes: explanation });
const blank = (prompt, answers, explanation, difficulty = "MEDIUM", marks = 1) => ({ type: "FILL_BLANK", prompt, options: [], acceptedAnswers: answers, correctIndex: 0, marks, difficulty, studyNotes: explanation });
const shortAnswer = (prompt, answers, explanation, difficulty = "HARD", marks = 2) => ({ type: "SHORT_ANSWER", prompt, options: [], acceptedAnswers: answers, correctIndex: 0, marks, difficulty, studyNotes: explanation });

const subjectBanks = [
  {
    title: "Python Programming Essentials", subject: "Python Programming", category: "Programming",
    questions: [
      mcq("Which keyword creates a function in Python?", ["function", "def", "fun", "define"], 1, "The def keyword begins a function definition."),
      tf("Python list elements can be changed after creation.", 0, "Lists are mutable sequences."),
      blank("Which built-in function returns the number of items in a collection?", ["len", "length"], "len() is Python's collection-size function."),
      shortAnswer("Explain the purpose of the Python self parameter in an instance method.", ["refers to current instance", "represents the instance", "current object"], "self refers to the instance on which the method is invoked.", "MEDIUM", 2),
      mcq("What does a dictionary store?", ["Key-value pairs", "Only ordered numbers", "A flat text file", "Compiled bytecode"], 0, "Dictionaries associate keys with values.", "EASY"),
      tf("Python tuples are immutable.", 0, "Tuple contents cannot be reassigned after creation."),
      mcq("Which operator performs integer division in Python?", ["/", "//", "%", "**"], 1, "// divides and discards the fractional remainder."),
      blank("Which exception represents a missing dictionary key?", ["KeyError"], "Accessing an absent key raises KeyError."),
      shortAnswer("How does a list comprehension differ from a normal loop?", ["concise way to create lists", "creates a new list in one expression", "compact loop for list creation"], "It combines iteration and result generation in an expression.", "MEDIUM", 2),
      mcq("Which data structure uses FIFO behavior?", ["Stack", "Queue", "Set", "Tuple"], 1, "A queue removes items in first-in, first-out order.", "HARD"),
    ],
  },
  {
    title: "Java & Object-Oriented Programming", subject: "Java & OOP", category: "Programming",
    questions: [
      mcq("Which keyword prevents a Java class from being subclassed?", ["static", "final", "abstract", "private"], 1, "A final class cannot have subclasses."),
      tf("Java supports multiple inheritance for classes.", 1, "A Java class extends only one class, but can implement many interfaces."),
      blank("What keyword creates a new object in Java?", ["new"], "The new keyword invokes a constructor and creates an instance."),
      shortAnswer("Describe polymorphism in object-oriented programming.", ["same interface multiple implementations", "objects take multiple forms", "runtime method behavior"], "Polymorphism allows one interface to represent different implementations.", "MEDIUM", 2),
      mcq("Which access modifier exposes a member across packages?", ["private", "protected", "public", "default"], 2, "public members are accessible everywhere with an object reference."),
      tf("An abstract method has no implementation.", 0, "Abstract methods declare behavior without a method body."),
      blank("Which keyword refers to the current object in Java?", ["this"], "this refers to the current instance."),
      mcq("Which collection permits no duplicate elements?", ["List", "Set", "Map", "Queue"], 1, "Set implementations reject duplicate elements."),
      shortAnswer("Differentiate an interface from an abstract class.", ["interface no object instantiation abstract class partial implementation", "interfaces define contracts abstract classes can share implementation"], "Interfaces mainly define contracts; abstract classes may provide state and partial implementation.", "HARD", 3),
      tf("Method overriding happens at runtime.", 0, "Virtual Java methods are dispatched based on the runtime object type."),
    ],
  },
  {
    title: "Database Management Systems", subject: "Database Management Systems (DBMS)", category: "Databases",
    questions: [
      mcq("Which normal form removes transitive dependencies?", ["1NF", "2NF", "3NF", "BCNF"], 2, "Third normal form eliminates transitive functional dependencies."),
      tf("A primary key can contain duplicate values.", 1, "Primary keys uniquely identify each row."),
      blank("What SQL keyword removes every row without the table structure?", ["truncate", "TRUNCATE"], "TRUNCATE quickly removes all table rows in supported databases."),
      shortAnswer("Explain the purpose of a database transaction.", ["groups operations atomically", "ensures atomic consistent work", "all or nothing database operations"], "Transactions group operations so they commit together or roll back completely."),
      mcq("Which JOIN returns unmatched rows from both tables?", ["INNER", "LEFT", "RIGHT", "FULL OUTER"], 3, "A full outer join includes unmatched rows from both inputs."),
      tf("ACID atomicity means all operations in a transaction succeed or all fail.", 0, "Atomicity prevents partially completed transactions."),
      blank("What SQL clause filters grouped aggregate results?", ["having", "HAVING"], "HAVING filters rows after GROUP BY aggregation."),
      mcq("Which index structure is commonly used for range queries?", ["Hash", "B-tree", "Bitmap only", "Text parser"], 1, "B-trees support ordered range traversal."),
      shortAnswer("What problem does an index solve?", ["faster data lookup", "speeds search and retrieval", "reduces scan cost"], "Indexes maintain a lookup structure for faster reads but add write/storage cost."),
      tf("Foreign keys always enforce referential integrity automatically.", 0, "The database validates that referenced values exist when constraints are enforced."),
    ],
  },
  {
    title: "Operating Systems Fundamentals", subject: "Operating Systems", category: "Computer Science",
    questions: [
      mcq("Which scheduler chooses from the ready queue for CPU time?", ["Disk", "Long-term", "Short-term", "File"], 2, "The short-term CPU scheduler selects ready processes for execution."),
      tf("A deadlock can occur when no process holds resources.", 1, "Deadlock requires circular wait among processes holding resources."),
      blank("What is the fixed-size unit of virtual memory transfer?", ["page", "Page"], "Virtual memory divides address spaces into pages."),
      shortAnswer("Name one condition required for deadlock.", ["mutual exclusion", "hold and wait", "no preemption", "circular wait"], "Deadlock commonly requires mutual exclusion, hold and wait, no preemption, and circular wait."),
      mcq("Which scheduling policy can cause starvation in a priority system?", ["FCFS", "Round Robin", "Strict priority", "CLOOK"], 2, "Low-priority jobs may wait indefinitely under strict priority scheduling."),
      tf("Virtual memory allows execution with only part of a process in RAM.", 0, "Demand paging loads needed pages instead of the entire process."),
      blank("Which IPC mechanism is a first-in first-out byte stream?", ["pipe", "Pipe"], "Anonymous and named pipes provide ordered byte streams."),
      mcq("What does context switching preserve?", ["Printer drivers", "Process state", "Disk partitions", "Network cables"], 1, "It saves and restores process register and scheduling state."),
      shortAnswer("Why are page replacement algorithms used?", ["select page to evict", "choose a page for removal", "free memory for a new page"], "They choose a resident page to evict when physical memory is full."),
      tf("A kernel manages hardware and process resources.", 0, "The kernel is the core privileged operating-system component."),
    ],
  },
  {
    title: "Computer Networks Foundations", subject: "Computer Networks", category: "Computer Science",
    questions: [
      mcq("Which protocol provides reliable ordered byte streams?", ["UDP", "TCP", "ARP", "ICMP"], 1, "TCP provides acknowledgments, retransmission, and ordered delivery."),
      tf("DNS translates names to IP addresses.", 0, "DNS is the hierarchical domain name resolution system."),
      blank("Which port does HTTPS commonly use?", ["443"], "HTTPS conventionally uses TCP port 443."),
      shortAnswer("Explain the role of an IP address.", ["identifies a device network interface", "logical address for routing", "host addressing"], "An IP address identifies a network interface for packet delivery."),
      mcq("Which OSI layer performs routing between networks?", ["Physical", "Data Link", "Network", "Session"], 2, "The Network layer determines logical paths and routes packets."),
      tf("ARP maps IP addresses to MAC addresses on a local network.", 0, "ARP resolves IPv4 addresses to link-layer addresses."),
      blank("Which HTTP method is designed to update a resource?", ["PUT", "patch", "PATCH"], "PUT/PATCH update resource state depending on replacement versus partial update."),
      mcq("What does a subnet mask divide?", ["CPU and memory", "Network and host portions", "DNS zones", "Ports"], 1, "The mask identifies network versus host bits in an IP address."),
      shortAnswer("Why is TLS used over HTTP?", ["encrypt authentication integrity", "secure communication", "encryption and integrity"], "TLS encrypts data and authenticates communication peers."),
      tf("UDP guarantees packet delivery.", 1, "UDP is connectionless and does not guarantee reliable delivery."),
    ],
  },
  {
    title: "Artificial Intelligence Basics", subject: "Artificial Intelligence", category: "Technology",
    questions: [
      mcq("Which search algorithm explores the deepest branch first?", ["BFS", "DFS", "Binary search", "Dijkstra on breadth"], 1, "Depth-first search follows a branch before backtracking."),
      tf("Supervised learning uses labeled training data.", 0, "Labels are the target values paired with training features."),
      blank("What algorithm measures k nearest training examples?", ["kNN", "knn", "KNN"], "K-nearest neighbors predicts from nearby examples."),
      shortAnswer("Explain overfitting in machine learning.", ["model learns noise", "poor generalization training data", "memorizes training examples"], "Overfitting fits training noise and generalizes poorly to unseen data."),
      mcq("Which activation function outputs 0 or 1 sharply?", ["Sigmoid", "Step", "ReLU", "Linear"], 1, "A step function maps values below/above a threshold to binary states."),
      tf("A validation set is used only for final test reporting.", 1, "Validation tunes choices; a held-out test set reports final performance."),
      blank("What metric combines precision and recall?", ["F1", "F1 score"], "The F1 score is the harmonic mean of precision and recall."),
      mcq("Which learning paradigm rewards actions over time?", ["Supervised", "Unsupervised", "Reinforcement", "Ensemble"], 2, "Reinforcement learning learns from rewards and penalties."),
      shortAnswer("Why is feature scaling useful for distance-based models?", ["equal feature influence", "same numeric scale", "prevents large ranges dominating"], "Scaling prevents features with large ranges from dominating distance calculations."),
      tf("An expert system represents knowledge with rules.", 0, "Rule-based expert systems use encoded if-then knowledge."),
    ],
  },
  {
    title: "Modern Web Development", subject: "Web Development", category: "Technology",
    questions: [
      mcq("Which HTML element defines a page's main navigation?", ["aside", "nav", "footer", "section"], 1, "The nav element represents navigation links."),
      tf("CSS Grid is a two-dimensional layout system.", 0, "Grid controls rows and columns together."),
      blank("Which React hook manages local state?", ["useState", "UseState"], "useState stores state and returns a setter function."),
      shortAnswer("Why is semantic HTML useful?", ["meaning accessibility structure", "clear content meaning", "better accessibility and maintainability"], "Semantic elements communicate structure to browsers and assistive technology."),
      mcq("Which HTTP status means a resource was not found?", ["200", "301", "404", "500"], 2, "404 indicates that the requested resource is unavailable."),
      tf("A REST API is required to use HTTP cookies.", 1, "Cookies are browser/HTTP state mechanisms and are commonly used in REST, but not required by REST."),
      blank("Which CSS unit scales with root font size?", ["rem"], "rem is relative to the root element's font size."),
      mcq("Which JavaScript method parses a JSON string?", ["JSON.stringify", "JSON.parse", "fetch", "Object.keys"], 1, "JSON.parse converts valid JSON text into a JavaScript value."),
      shortAnswer("How does CORS restrict browser requests?", ["server allowed origins", "controls cross origin access", "browser origin policy"], "CORS lets servers declare which origins may access responses."),
      tf("Vite is a frontend build tool and development server.", 0, "Vite serves modules quickly and builds production assets."),
    ],
  },
  {
    title: "Logical Aptitude Practice", subject: "Logical Aptitude", category: "Aptitude",
    questions: [
      mcq("What comes next: 2, 4, 8, 16, ?", ["20", "24", "32", "64"], 2, "Each number is doubled, so 16 becomes 32."),
      tf("If all roses are flowers, every flower is a rose.", 1, "The second statement reverses the relationship and is not valid."),
      blank("Complete: 1, 1, 2, 3, 5, ?", ["8"], "The next Fibonacci number is 8."),
      shortAnswer("Two people have four children. How many children are in the family?", ["4", "four"], "The statement directly says they have four children."),
      mcq("Which word is most similar to 'precise'?", ["Exact", "Vague", "Slow", "Large"], 0, "Precise and exact both indicate accuracy and exactness."),
      tf("In a valid syllogism, the conclusion must follow from both premises.", 0, "Deductive validity requires premises to logically support the conclusion."),
      blank("What comes next: Z, X, V, T, ?", ["R"], "The sequence moves backward by two letters."),
      mcq("A is taller than B. C is shorter than B. Who is shortest?", ["A", "B", "C", "Cannot tell"], 2, "C is shorter than B, who is shorter than A."),
      shortAnswer("If an item is true, what is the truth value of its negation?", ["false"], "Negation reverses true to false."),
      tf("All prime numbers are odd.", 1, "Two is an even prime number."),
    ],
  },
];

async function main() {
  const passwordHashes = new Map();
  for (const account of accounts) {
    passwordHashes.set(account.email, await bcrypt.hash(account.password, 12));
  }

  for (const account of accounts) {
    await prisma.user.upsert({
      where: { email: account.email },
      update: { name: account.name, role: account.role, passwordHash: passwordHashes.get(account.email) },
      create: { name: account.name, email: account.email, role: account.role, passwordHash: passwordHashes.get(account.email) },
    });
  }

  const host = await prisma.user.findUnique({ where: { email: "host@quickquiz.local" } });
  for (const bank of subjectBanks) {
    const questions = bank.questions.map((question, position) => ({ ...question, position }));
    let quiz = await prisma.quiz.findFirst({ where: { title: bank.title, creatorId: host.id } });
    if (!quiz) {
      quiz = await prisma.quiz.create({
        data: {
          title: bank.title,
          subject: bank.subject,
          category: bank.category,
          difficulty: "MEDIUM",
          timeLimitSec: 20,
          attemptLimit: 0,
          approved: true,
          isPublic: true,
          creatorId: host.id,
          questions: { create: questionCreateData(questions) },
        },
        include: { _count: { select: { questions: true } } },
      });
    } else {
      quiz = await prisma.$transaction(async (transaction) => {
        await transaction.question.deleteMany({ where: { quizId: quiz.id } });
        return transaction.quiz.update({
          where: { id: quiz.id },
          data: {
            subject: bank.subject,
            category: bank.category,
            difficulty: "MEDIUM",
            timeLimitSec: 20,
            attemptLimit: 0,
            approved: true,
            isPublic: true,
            questions: { create: questionCreateData(questions) },
          },
          include: { _count: { select: { questions: true } } },
        });
      });
    }
    console.log(`Seeded ${bank.subject}: ${bank.questions.length} questions (${quiz.id})`);
  }

  console.log("\nQuickQuiz seed accounts:");
  for (const account of accounts) console.log(`${account.role}: ${account.email} / ${account.password}`);
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());
