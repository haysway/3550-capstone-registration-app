import { useEffect, useState } from "react";
import { useRouteLoaderData } from "react-router-dom";
import CourseCard from "../components/CourseCard.jsx";
import useHttp from "../hooks/useHttp.js";
import { toDashboardCourse } from "../services/studentCourses.js";
import { DATABASE_URL } from "../utils/firebase.js";

export default function CourseCatalog() {
    const token = useRouteLoaderData("root");
    const { isLoading, error, sendRequest } = useHttp();
    const [courses, setCourses] = useState([]);
    const [reloadKey, setReloadKey] = useState(0);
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
            ) : courses.length ? (
                <section aria-label="Available courses">
                    <div className="course-grid">
                        {courses.map((course) => (
                            <CourseCard key={course.id} course={course} />
                        ))}
                    </div>
                </section>
            ) : (
                <div className="empty-state">
                    <h2>No courses available</h2>
                    <p>Check back later for new courses.</p>
                </div>
            )}
        </main>
    );
}