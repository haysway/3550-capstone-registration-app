import { useEffect, useState } from "react";
import { useRouteLoaderData } from "react-router-dom";
import CourseCard from "../components/CourseCard.jsx";
import CourseTable from "../components/CourseTable.jsx";
import useHttp from "../hooks/useHttp.js";
import { toDashboardCourse } from "../services/studentCourses.js";
import { DATABASE_URL } from "../utils/firebase.js";
import styles from "./CourseCatalog.module.css";

export default function CourseCatalog() {
    const token = useRouteLoaderData("root");
    const { isLoading, error, sendRequest } = useHttp();
    const [courses, setCourses] = useState([]);
    const [reloadKey, setReloadKey] = useState(0);
    const [titleInput, setTitleInput] = useState("");
    const [titleQuery, setTitleQuery] = useState("");
    const [department, setDepartment] = useState("");
    const [view, setView] = useState("cards");
    const coursesUrl = `${DATABASE_URL.replace(/\/$/, "")}/courses.json${
        token && token !== "EXPIRED" ? `?auth=${encodeURIComponent(token)}` : ""
    }`;

    useEffect(() => {
        sendRequest(coursesUrl, {}, (data) => {
            setCourses(
                Object.entries(data || {})
                    .filter(([, course]) => course && typeof course === "object")
                    .map(([id, course]) => toDashboardCourse(id, course))
            );
        });
    }, [coursesUrl, reloadKey, sendRequest]);

    const departments = [...new Set(courses.map((course) => course.department).filter(Boolean))].sort();
    const filteredCourses = courses.filter((course) => {
        const titleMatches = course.title?.toLowerCase().includes(titleQuery);
        const departmentMatches = !department || course.department === department;
        return titleMatches && departmentMatches;
    });

    function handleSearch(event) {
        event.preventDefault();
        setTitleQuery(titleInput.trim().toLowerCase());
    }

    return (
        <main className="dashboard">
            <h1>Course Catalog</h1>
            <h2>Browse, search, and filter through all available classes</h2>
            {isLoading ? (
                <p role="status">Loading courses…</p>
            ) : error ? (
                <div>
                    <p role="alert" className="error-message">{error}</p>
                    <button className="button" onClick={() => setReloadKey((key) => key + 1)}>
                        Try again
                    </button>
                </div>
            ) : (
                <>
                    <section className={styles.catalogControls} aria-label="Course filters and display options">
                        <form className={styles.searchForm} onSubmit={handleSearch}>
                            <label className="sr-only" htmlFor="course-title-search">Search by course title</label>
                            <input
                                id="course-title-search"
                                className={styles.searchInput}
                                type="search"
                                placeholder="Search course title"
                                value={titleInput}
                                onChange={(event) => setTitleInput(event.target.value)}
                            />
                            <button className="button" type="submit">Search</button>
                        </form>

                        <label className={styles.departmentFilter}>
                            <span>Department</span>
                            <select value={department} onChange={(event) => setDepartment(event.target.value)}>
                                <option value="">All departments</option>
                                {departments.map((item) => (
                                    <option key={item} value={item}>{item}</option>
                                ))}
                            </select>
                        </label>

                        <div className={styles.viewToggle} role="group" aria-label="Course display style">
                            <button
                                className={view === "cards" ? styles.selectedView : ""}
                                type="button"
                                aria-pressed={view === "cards"}
                                onClick={() => setView("cards")}
                            >
                                Cards
                            </button>
                            <button
                                className={view === "table" ? styles.selectedView : ""}
                                type="button"
                                aria-pressed={view === "table"}
                                onClick={() => setView("table")}
                            >
                                Table
                            </button>
                        </div>
                    </section>

                    <p className={styles.resultCount} aria-live="polite">
                        {filteredCourses.length} {filteredCourses.length === 1 ? "course" : "courses"}
                    </p>

                    {filteredCourses.length ? view === "cards" ? (
                        <section aria-label="Available courses">
                            <div className="course-grid">
                                {filteredCourses.map((course) => (
                                    <CourseCard key={course.id} course={course} />
                                ))}
                            </div>
                        </section>
                    ) : (
                        <CourseTable courses={filteredCourses} />
                    ) : (
                        <div className="empty-state">
                            <h2>No matching courses</h2>
                            <p>Try a different title or department filter.</p>
                        </div>
                    )}
                </>
            )}
        </main>
    );
}