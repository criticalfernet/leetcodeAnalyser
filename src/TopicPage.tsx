import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import type { Question } from "./types";
import { getProgressTopic, getQuestions, markQuestionDone } from "./api";
import QuestionItem from "./components/QuestionItem";
import { ArrowLeft, CheckCircle2, Award, ArrowDownWideNarrow, ArrowUpWideNarrow } from "lucide-react";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from "recharts";
import './styles/topicPage.css'

interface Props {
  scores: Record<string, number>;
}

type SortOption = "question-Id" | "rating";

export default function TopicPage({ scores }: Props) {
  const location = useLocation();
  const navigate = useNavigate();
  const slug = location.pathname.split("/")[2];

  const [questions, setQuestions] = useState<Question[]>([]);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [done, setDone] = useState<Set<number>>(new Set());
  const [refresh, setRefresh] = useState(0);
  const [difficultyFilter, setDifficultyFilter] = useState<"All" | "Easy" | "Medium" | "Hard">("All");
  const [search, setSearch] = useState("");
  const [hideCompleted, setHideCompleted] = useState(false);
  const [sortOption, setsortOption] = useState<SortOption>("question-Id");
  const [descOption, setdescOption] = useState(false);

  function selectQuestion(id: number) {
    setSelected((prev) => {
      const next = new Set(prev);

      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }

      return next;
    });
  }

  useEffect(() => {
    (async () => {
      setQuestions(await getQuestions(slug));
    })();
  }, [slug]);

  useEffect(() => {
    (async () => {
      const data = await getProgressTopic(slug);
      setDone(new Set(data.questionIds));
    })();
  }, [refresh]);

  const stats = getTopicStats(questions, done);

  const chartData = [
    { name: "Easy", solved: stats.easy, remaining: stats.easyTotal - stats.easy, color: "#10b981" },
    { name: "Medium", solved: stats.medium, remaining: stats.mediumTotal - stats.medium, color: "#f59e0b" },
    { name: "Hard", solved: stats.hard, remaining: stats.hardTotal - stats.hard, color: "#ef4444" },
  ];

  const pieData = [
    { name: "Easy Solved", value: stats.easy, fill: "#10b981" },
    { name: "Medium Solved", value: stats.medium, fill: "#f59e0b" },
    { name: "Hard Solved", value: stats.hard, fill: "#ef4444" },
  ].filter((item) => item.value > 0);

  const filteredQuestions = questions.filter((question) => {
    const matchesDifficulty = difficultyFilter === "All" || question.difficulty === difficultyFilter;
    const matchesSearch = question.title.toLowerCase().includes(search.toLowerCase()) ||
      question.frontendId.toString() === search.trim();

    const matchesCompletion = !hideCompleted || !done.has(question.frontendId);
    return matchesDifficulty && matchesSearch && matchesCompletion;
  });

  filteredQuestions.sort((a,b) => {
    switch (sortOption) {
      case "question-Id":
        return Number(a.frontendId) - Number(b.frontendId);

      case "rating":
        return a.rating - b.rating;

      default:
        return 0;
    }
  })

  if(descOption) filteredQuestions.reverse();

  return (
    <div className="main-container-outer">
      <div className="main-container-inner">

        <div>
          <button
            onClick={() => navigate("/")}
            className="back-button"
          >
            <ArrowLeft size={14} /> Back to Dashboard
          </button>

          <div className="topic-header">
            <div>
              <h1 className="font-extrabold capitalize text-[var(--text-50)] tracking-tight">
                {slug.replace(/-/g, " ")}
              </h1>
              <p className="rating-container">
                <Award size={16} className="text-[var(--accent-300)]" />
                Topic Rating:{" "}
                <span className="font-semibold text-[var(--accent-400)]">
                  {Math.round((scores[slug] ?? 0) * 2000)}
                </span>
              </p>
            </div>

            <button
              disabled={selected.size === 0}
              onClick={async () => {
                for (const questionId of selected) {
                  await markQuestionDone(questionId);
                }
                setSelected(new Set());
                setRefresh((prev) => prev + 1);
              }}
              className={`complete-button ${selected.size > 0 ? "active" : "disabled"}`}
            >
              <CheckCircle2 size={16} /> Mark {selected.size} Completed
            </button>
          </div>
        </div>

        <div className="dashboard-grid">

          <div className="lg:col-span-2 grid grid-cols-2 sm:grid-cols-4 gap-4">
            <Numericalcards stats={stats} dtype={"All"} />
            <Numericalcards stats={stats} dtype={"Easy"} />
            <Numericalcards stats={stats} dtype={"Medium"} />
            <Numericalcards stats={stats} dtype={"Hard"} />

            <Breakdown chartData={chartData} />
          </div>

          {/* Recharts Pie Visualization */}
          <div className="solved-chart">
            <span className="text-xs font-semibold text-[var(--primary-300)] uppercase tracking-wider mb-2 self-start">
              Solved Distribution
            </span>
            {pieData.length > 0 ? (
              <div className="h-48 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={pieData}
                      cx="50%"
                      cy="50%"
                      innerRadius={35}
                      outerRadius={55}
                      dataKey="value"
                    >
                      {pieData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.fill} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#2c2924",
                        border: "1px solid #92846c",
                        borderRadius: "8px",
                      }}
                      itemStyle={{ color: "#f2e9d9" }}
                    />
                    <Legend wrapperStyle={{ fontSize: "12px", paddingTop: "10px" }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="text-center py-8 text-[var(--primary-100)] text-xs">
                No solved questions in this topic yet.
              </div>
            )}
          </div>
        </div>


        <div className="space-y-3">
          <Top filter={difficultyFilter} onFilterChange={setDifficultyFilter} search={search} onSearchChange={setSearch} hideCompleted={hideCompleted} onHideCompletedChange={setHideCompleted} sortOption={sortOption} onSortChange={setsortOption} desc={descOption} onDescChange={setdescOption}/>

          <ul className="space-y-2">
            {filteredQuestions.map((question) => (
              <QuestionItem
                key={question.frontendId}
                question={question}
                selected={selected.has(question.frontendId)}
                done={done.has(question.frontendId)}
                onSelect={() => selectQuestion(question.frontendId)}
              />
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}


interface StatsType {
  totalDone: number;
  total: number;
  easy: number;
  medium: number;
  hard: number;
  easyTotal: number;
  mediumTotal: number;
  hardTotal: number;
}

function getTopicStats(questions: Question[], done: Set<number>): StatsType {
  const total = questions.length;

  let easy = 0;
  let medium = 0;
  let hard = 0;

  for (const question of questions) {
    if (question.difficulty === "Easy" && done.has(question.frontendId)) {
      easy++;
    }

    if (question.difficulty === "Medium" && done.has(question.frontendId)) {
      medium++;
    }

    if (question.difficulty === "Hard" && done.has(question.frontendId)) {
      hard++;
    }
  }

  return {
    totalDone: done.size,
    total,
    easy,
    medium,
    hard,
    easyTotal: questions.filter((q) => q.difficulty === "Easy").length,
    mediumTotal: questions.filter((q) => q.difficulty === "Medium").length,
    hardTotal: questions.filter((q) => q.difficulty === "Hard").length,
  };
}

interface TopProps {
  filter: "All" | "Easy" | "Medium" | "Hard";
  onFilterChange: (difficulty: "All" | "Easy" | "Medium" | "Hard") => void;
  search: string;
  onSearchChange: (search: string) => void;
  hideCompleted: boolean;
  onHideCompletedChange: (value: boolean) => void;
  sortOption: SortOption;
  onSortChange: (value: SortOption) => void;
  desc: boolean;
  onDescChange:  (value: boolean) => void;
}

function FilterDoneCheckBox({hideCompleted, onHideCompletedChange} : {hideCompleted:boolean, onHideCompletedChange: (value: boolean) => void}) {
  return (
  <label
    className={`
      flex items-center gap-2 px-3 py-1.5 rounded-lg border
      cursor-pointer select-none whitespace-nowrap mr-2
      transition-all duration-100
      ${hideCompleted
        ? "text-orange-200 border-orange-400/60 bg-orange-700/20"
        : "text-stone-400 border-orange-300/20 bg-orange-950/20 hover:text-orange-200 hover:bg-orange-900/30"
      }
    `}
  >
    <input
      type="checkbox"
      checked={hideCompleted}
      onChange={(e) => onHideCompletedChange(e.target.checked)}
      className="sr-only"
    />

    <span className={`
      flex items-center justify-center w-4 h-4 rounded border
      transition-all duration-200
      ${hideCompleted
        ? "bg-orange-600/50 border-orange-400/70 text-orange-100"
        : "bg-transparent border-orange-300/40"
      }
    `}>
      {hideCompleted && (
        <svg viewBox="0 0 20 20" fill="none" className="w-3 h-3">
          <path
            d="M4 10l4 4 8-8"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      )}
    </span>

    <span className="text-xs font-semibold">Hide Solved</span>
  </label>
  )
}

interface sortQuestionsMenuProps {
  sortOption: SortOption;
  onSortChange: (value: SortOption) => void;
  desc: boolean;
  onDescChange: (value: boolean) => void;
}

function SortQuestionsMenu({
  sortOption,
  onSortChange,
  desc,
  onDescChange
}: sortQuestionsMenuProps) {
  const options: Array<{ value: SortOption; label: string }> = [
    { value: "question-Id", label: "Question Id" },
    { value: "rating", label: "Rating" },
  ];

  return (
      <div className="relative flex items-center rounded-lg border border-slate-700/50 bg-slate-800/50 p-1">
        <div
          className={`
            absolute top-1 bottom-1 left-1 w-24
            rounded-md border-2 border-indigo-800/40 bg-indigo-700/25
            transition-transform duration-200 ease-in-out
            ${sortOption === "rating" ? "translate-x-full" : "translate-x-0"}
          `}
        />

        {options.map((option) => (
          <label
            key={option.value}
            className={`
              relative z-10 w-24 px-3 py-1.5 text-center
              text-xs font-semibold cursor-pointer whitespace-nowrap
              transition-colors duration-300
              ${sortOption === option.value
                ? "text-indigo-200"
                : "text-slate-400 hover:text-slate-200"
              }
            `}
          >
            <input
              type="radio"
              name="question-sort"
              value={option.value}
              checked={sortOption === option.value}
              onChange={() => onSortChange(option.value)}
              className="sr-only"
            />
            {option.label}
          </label>
        ))}

      <span className="h-6 w-px bg-slate-600/50 mx-1" />

      <button
        type="button"
        onClick={() => onDescChange(!desc)}
        className="p-2 rounded-lg text-slate-300 hover:text-white transition-all duration-100"
      >
        {desc ? (
          <ArrowDownWideNarrow size={18} />
        ) : (
          <ArrowUpWideNarrow size={18} />
        )}
      </button>
    </div>
  );
}



function Top({ filter, onFilterChange, search, onSearchChange, hideCompleted, onHideCompletedChange, 
  sortOption, onSortChange, desc, onDescChange }: TopProps) {
  const options: Array<"All" | "Easy" | "Medium" | "Hard"> = ["All", "Easy", "Medium", "Hard"];

  const styles = {
    All: "text-stone-200 border-stone-400/40 bg-stone-200/15 hover:bg-stone-200/25",
    Easy: "text-teal-300 border-teal-500/40 bg-teal-500/20 hover:bg-teal-500/30",
    Medium: "text-amber-300 border-amber-500/40 bg-amber-500/20 hover:bg-amber-500/30",
    Hard: "text-rose-300 border-rose-500/40 bg-rose-500/20 hover:bg-rose-500/30",
  };

  const activeStyles = {
    All: "ring-2 ring-stone-300 bg-stone-200/30",
    Easy: "ring-2 ring-teal-500 bg-teal-500/30",
    Medium: "ring-2 ring-amber-500 bg-amber-500/30",
    Hard: "ring-2 ring-rose-500 bg-rose-500/30",
  };

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <h3 className="text-lg font-bold text-[var(--text-50)]">Questions</h3>

        <input
          type="text"
          placeholder="Search questions..."
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          className="question-search"
        />

        <SortQuestionsMenu sortOption={sortOption} onSortChange={onSortChange} desc={desc} onDescChange={onDescChange}/>
      </div>

      <div className="flex items-center gap-2">
        <FilterDoneCheckBox hideCompleted={hideCompleted} onHideCompletedChange={onHideCompletedChange}/>

        {options.map((level) => {
          const isActive = filter === level;
          return (
            <button
              key={level}
              type="button"
              onClick={() => onFilterChange(isActive && level !== "All" ? "All" : level)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-all ${styles[level]
                } ${isActive ? activeStyles[level] : "opacity-70 hover:opacity-100"}`}
            >
              {level}
            </button>
          );
        })}
      </div>
    </div>
  );
}


function Numericalcards({ stats, dtype }: { stats: StatsType, dtype: string }) {

  const accentColor =
    dtype === "Easy"
      ? "#0f9568"
      : dtype === "Medium"
        ? "#b77504"
        : dtype === "Hard"
          ? "#e32e2e"
          : "var(--text-900)";

  const borderColor = accentColor;

  function getTitle(diff: string) {
    if (diff === "All") return "Total Solved";
    return diff;
  }

  function getStats(diff: string) {
    if (diff === "All") return <p className="text-2xl font-bold">
      {stats.totalDone} <span className="text-xs font-normal text-[var(--text-800)]">/ {stats.total}</span>
    </p>;
    if (diff === "Easy") return <p className="text-2xl font-bold">
      {stats.easy} <span className="text-xs font-normal text-[var(--text-800)]">/ {stats.easyTotal}</span>
    </p>;
    if (diff === "Medium") return <p className="text-2xl font-bold">
      {stats.medium} <span className="text-xs font-normal text-[var(--text-800)]">/ {stats.mediumTotal}</span>
    </p>;
    if (diff === "Hard") return <p className="text-2xl font-bold">
      {stats.hard} <span className="text-xs font-normal text-[var(--text-800)]">/ {stats.hardTotal}</span>
    </p>;
  }

  return (
    <div className="numerical-card" style={{ color: accentColor, borderColor: borderColor }}>
      <span className="text-xs font-bold block mb-1">{getTitle(dtype)}</span>
      {getStats(dtype)}
    </div>
  )
}

interface chartType {
  name: string;
  solved: number;
  remaining: number;
  color: string;
}

function Breakdown({ chartData }: { chartData: chartType[] }) {
  return (
    <div className="completion-breakdown">
      <span className="completion-title">
        Completion breakdown
      </span>
      {chartData.map((d) => {

        const total = d.solved + d.remaining;
        const isZeroTotal = total === 0;
        const percentage = isZeroTotal ? 100 : (d.solved / total) * 100;

        return (
          <div key={d.name} className="space-y-1">
            <div className="completion-label">
              <span className="text-[var(--text-700)] font-semibold">{d.name}</span>
              <span className="text-[var(--text-700)]">
                {d.solved} of {d.solved + d.remaining}
              </span>
            </div>
            <div className="completion-bar">
              <div
                className="completion-fill"
                style={{
                  backgroundColor: d.color,
                  width: `${percentage}%`,
                  opacity: isZeroTotal ? 0.4 : 1
                }}
              ></div>
            </div>
          </div>
        )
      })}
    </div>
  )
}