# ALGO Compass

**A recommendation system for LeetCode.**

ALGO Compass turns your LeetCode solving history into recommendations. Instead of simply tracking which problems you've solved, it analyzes your practice patterns to identify which topics deserve your attention next.

The central question behind the project is:

> **What should I practice right now?**

It combines LeetCode's problem database, submission history, problem difficulty ratings, and a custom recommendation model to help make practice more structured.

---

## Screenshots

### Dashboard

![ALGO Compass Dashboard](docs/images/dashboard.png)

*The main dashboard showing overall solving statistics, topic recommendations, practice distribution, and activity heatmap.*

### Topic Analytics

![Topic Analytics](docs/images/topic-analytics.png)

*A detailed topic view showing problem completion, difficulty distribution, topic rating, and individual questions.*

---

## Motivation

Most LeetCode trackers answer one question:

> What have I solved?

But knowing what you've solved doesn't necessarily tell you what you should solve next.

For example:

- You might have solved 30 Dynamic Programming problems, but haven't practiced the topic in months.
- You might have solved only 2 Graph problems, but both were completed yesterday.

Simply counting completed problems cannot distinguish these situations.

I attempt to solve this by evaluating practice history rather than treating every completed problem equally.

---

## Features

### Topic Tracking

Problems are organized by their associated topics.

Each topic has a dedicated page containing:

- Topic priority rating.
- Total available questions.
- Completed questions.
- Easy / Medium / Hard completion breakdown.
- Individual question listings.

### Automated LeetCode Synchronization

I included a browser extension that detects completed LeetCode submissions and synchronizes progress automatically.

Once configured, the extension works in the background while solving problems.

### Topic Recommendations

The recommendation engine calculates a practice-priority score for every topic.

It considers:

- How recently questions were solved.
- The difficulty and rating of solved questions.
- The total number of questions available in a topic.
- A small interview-relevance multiplier.

The three highest-priority topics are displayed on the dashboard.

### Practice Analytics

The dashboard provides an overview of:

- Total solved questions.
- Total available questions.
- Overall problem coverage.
- Topic-wise solving distribution.
- Historical practice activity.

---

## Recommendation Model

Rather than using a simple completed-question count or the timestamp of the most recent solve, it evaluates the accumulated practice history of each topic.

The model consists of three main components:

1. Recency decay.
2. Difficulty-weighted freshness.
3. Interview relevance.

### 1. Recency Decay

Older practice should gradually lose its influence.

I used an exponential decay with a half-life of 30 days.

For a solved question:

\[
D(t)=2^{-\frac{t}{30}}
\]

Where:

- \(t\) is the number of days since the question was last solved.


The important distinction is that every solved question contributes independently.
Solving one question today does not completely reset the freshness of an entire topic. A topic with substantial recent practice can therefore remain relatively fresh even if some of its questions were solved a long time ago.

### 2. Difficulty and Rating Weighting

Not all questions represent the same amount of practice.

A Hard problem should generally contribute more to topic freshness than an Easy problem.

ALGO Compass uses CLIST problem ratings when available to estimate question difficulty more granularly.

The rating is clamped to a range of 800–2500 and converted into a weight:

\[
R(q)=1+4\left(
\frac{\operatorname{clamp}(r,800,2500)-800}{1700}
\right)^{1.2}
\]

Where \(r\) is the problem's rating.

The resulting weight ranges from 1 to 5.

If a problem does not have an available CLIST rating, a difficulty-based fallback is used.

### 3. Topic Freshness

Each solved question contributes its decayed freshness multiplied by its difficulty/rating weight.

For a topic \(T\):

\[
F(T)=\sum_{q\in S_T}D(t_q)\cdot R(q)
\]

Where:

- \(S_T\) is the set of solved questions belonging to topic \(T\).
- \(D(t_q)\) is the recency decay.
- \(R(q)\) is the question's difficulty/rating weight.


The resulting practice-priority score is:

\[
P(T)=1-freshness
\]

A higher score indicates that the topic deserves more attention.

### 4. Interview Relevance

Some topics are more commonly relevant to technical interviews than others.
so I incorporated a small multiplicative interview bias.

These values provide a small adjustment rather than overriding actual practice history.

### 5. Final Ranking

Once scores are calculated, topics are sorted in descending order.

The three topics with the highest priority scores are displayed as the dashboard recommendations.

The model is intentionally designed to be explainable and deterministic rather than relying on an opaque machine-learning model.

---

## Data Synchronization

ALGO Compass uses multiple external data sources, each serving a different purpose.

### LeetCode GraphQL API

LeetCode's unofficial GraphQL API is used to retrieve the problem catalogue and submission history.
>[!WARNING] LeetCode's GraphQL API is unofficial and may change.

The backend communicates with:

`https://leetcode.com/graphql`

There are two primary synchronization operations.

#### Problem Catalogue Synchronization

The `problemsetQuestionList` GraphQL query retrieves:

- Question ID.
- Question title.
- Question slug.
- Difficulty.
- Acceptance statistics.
- Associated topic tags.


The retrieved questions and topics are stored in PostgreSQL through Prisma.
Existing questions and topics are handled using database upserts to avoid creating duplicate records.

#### Submission History Synchronization

To determine when a problem was last accepted, the backend uses the `submissionList` GraphQL query.

It retrieves recent submissions for a particular question using:

- Question slug.
- Submission status.
- Submission timestamp.

The backend searches the returned submissions for the latest Accepted entry and records its timestamp.
This timestamp is used as the question's `lastAcceptedAt` value in the database.
The submission history request uses the `LEETCODE_SESSION` cookie.

### CLIST API

LeetCode provides difficulty categories, but these do not always capture the relative difficulty of individual questions particularly well.

ALGO Compass uses [CLIST](https://clist.by/) to retrieve individual problem ratings.

The integration uses the CLIST API v4:

`https://clist.by/api/v4/problem/`

Each question is matched using:

- LeetCode resource.
- Question slug.

The backend retrieves the corresponding rating and stores it in the question record.
Questions without an available CLIST rating retain a default value of `-1`, which uses the difficulty-based fallback in the recommendation model.

CLIST authentication uses API key authentication through the backend's environment variables.

---

## Browser Extension

The browser extension provides the connection between LeetCode and ALGO Compass.

Its purpose is to detect completed LeetCode submissions and notify the backend without requiring manual interaction with the dashboard.

### How It Works

The extension runs a background script that monitors completed network requests made by LeetCode.

Its workflow is:

1. **Session Detection**
   When the extension starts, it retrieves the user's existing `LEETCODE_SESSION` cookie from LeetCode using the browser's cookie API.

2. **Submission Detection**
   The extension listens for completed requests matching LeetCode's problem submission endpoint:
   `https://leetcode.com/problems/*/submit/`
   It extracts the problem slug from the request URL.

3. **Synchronization Trigger**
   After detecting a completed submission request, the extension waits briefly before notifying the backend.

4. **Accepted Submission Verification**
   The backend waits for LeetCode to synchronize the submission, then queries the GraphQL submission history for that problem.
   It checks whether an Accepted submission exists and retrieves its timestamp.

5. **Database Update**
   If an accepted submission is found, the corresponding progress record is inserted or updated through Prisma.


### Why Use an Extension?

LeetCode does not provide a straightforward public API for retrieving a complete, authenticated list of a user's solved questions.

Rather than continuously polling submission history or repeatedly downloading large amounts of data, the extension uses the user's normal LeetCode browsing activity as a synchronization trigger.

This:
- Avoids unnecessary full-history requests.
- Synchronizes individual problems as they are encountered.
- Uses the user's existing LeetCode session.
- Keeps submission detection separate from the dashboard.
- Allows the backend to independently verify accepted submissions.

The extension is intentionally lightweight. It detects activity and forwards the relevant problem identifier.

---

## Architecture

ALGO Compass consists of four main components:

- React frontend.
- Express backend.
- PostgreSQL database.
- Browser extension.

### System Architecture

```text
                  External Services
                 /                \
                /                  \
       LeetCode GraphQL          CLIST API
                \                  /
                 \                /
                  Express Backend
                         |
                    Prisma ORM
                         |
                    PostgreSQL
                         |
                  React Frontend
                         ^
                         |
                  Browser Extension
                         |
                      LeetCode
```


### Database

PostgreSQL stores the problem catalogue, topic relationships, and practice history.
Prisma provides the ORM layer and database access.

The main entities are:

| Model | Purpose |
|---|---|
| `Question` | LeetCode problem metadata and rating |
| `Topic` | topics and their associated questions |
| `UserQuestionProgress` | Latest accepted timestamp for each question |


---

## Tech Stack

| Component | Technology |
|---|---|
| Frontend | React 19 |
| Language | TypeScript |
| Styling | Tailwind CSS |
| Routing | React Router |
| Charts | Recharts |
| Date utilities | date-fns |
| Backend | Node.js |
| Server | Express 5 |
| Database | PostgreSQL |
| ORM | Prisma |
| Browser Extension | JavaScript, WebExtension APIs |
| External Problem Data | LeetCode GraphQL API |
| Problem Ratings | CLIST API v4 |
| Communication | REST API |

---

## Getting Started

### Prerequisites

Make sure the following are installed:

- Node.js and npm.
- PostgreSQL.
- A browser supporting the extension's Manifest V2 and WebExtension APIs (preferably a Chromium based browser like Brave).
- A CLIST account and API credentials if you want to retrieve problem ratings.

### 1. Clone the Repository

```bash
git clone https://github.com/criticalfernet/leetcodeAnalyser.git

cd leetcodeAnalyser
```

### 2. Install Dependencies

Install frontend dependencies:

```bash
npm install
```

Install backend dependencies:

```bash
cd backend
npm install
```

### 3. Configure Environment Variables

Create a `.env` file inside the `backend` directory.

```env
# Note do NOT edit this since 5000 is hardcoded right now, I will make it dynamic in future.
PORT=5000

DATABASE_URL="postgresql://USER:PASSWORD@localhost:5432/leetcode_analyser"

CLIST_USERNAME="your_clist_username"
CLIST_API_KEY="your_clist_api_key"

LEETCODE_SESSION=""
```

### 4. Initialize the Database

From the backend directory:

```bash
npx prisma migrate dev
```

This applies the database migrations and generates the Prisma client.

### 5. Start the Application

Return to the project root:

```bash
cd ..
```

Start the frontend and backend together:

```bash
npm run dev
```

The frontend runs through Vite, while the backend runs on the port 5000.

### 6. Load the Browser Extension

1. Open your browser's extension management page.
2. Enable Developer Mode if required.
3. Select **Load unpacked**.
4. Select the repository's `extension` directory.
5. Open LeetCode and make sure you are logged in.
6. Keep the backend running while using the extension.

The extension automatically synchronizes the session when its background script starts.

---

## Future Improvements

Some planned improvements include:

- More detailed difficulty-weighted analytics.
- Improved recommendation explanations.
- Additional practice statistics.
- Improved extension feedback and synchronization status.
- Production deployment and a more configurable user setup.
- Remove hardcoded dependance on port 5000.

---

## Author
Developed by [criticalfernet](https://github.com/criticalfernet).