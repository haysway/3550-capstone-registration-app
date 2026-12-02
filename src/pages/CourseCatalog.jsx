import { useRef, useState } from "react";
import { Link, useRouteLoaderData } from "react-router-dom";
import CourseCard from "../components/CourseCard.jsx";
import CourseTable from "../components/CourseTable.jsx";
import RegistrationDialog from "../components/RegistrationDialog.jsx";
import useCourseRegistration from "../hooks/useCourseRegistration.js";
import { isEnrolled } from "../services/studentCourses.js";
import styles from "./CourseCatalog.module.css";

export default function CourseCatalog() {
    const token = useRouteLoaderData("root");
    const role = localStorage.getItem("role");
    const userId = localStorage.getItem("userId");
    const isStudent = Boolean(token && token !== "EXPIRED" && role === "Student");
    const { courses, isLoading, error, register, retry } = useCourseRegistration();
    const dialogRef = useRef(null);
    const [selectedCourse, setSelectedCourse] = useState(null);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [registrationError, setRegistrationError] = useState("");
    const [message, setMessage] = useState("");
    const [titleInput, setTitleInput] = useState("");
    const [titleQuery, setTitleQuery] = useState("");
    const [department, setDepartment] = useState("");
    const [view, setView] = useState("cards");

    const departments = [...new Set(courses.map((course) => course.department).filter(Boolean))].sort();
    const filteredCourses = courses.filter((course) => {
        const titleMatches = course.title?.toLowerCase().includes(titleQuery);
        const departmentMatches = !department || course.department === department;
        return titleMatches && departmentMatches;
    }).map((course) => {
        const enrolledCount = Object.values(course.students || {}).filter(Boolean).length;
        const occupiedSeats = Math.max(Number(course.occupiedSeats) || 0, enrolledCount);
        return {
            ...course,
            availableSeats: Math.max(0, (Number(course.seats) || 0) - occupiedSeats),
            isRegistered: isStudent && isEnrolled(course.students, userId),
        };
    });

    function handleSearch(event) {
        event.preventDefault();
        setTitleQuery(titleInput.trim().toLowerCase());
    }

    function requestRegistration(course) {
        setSelectedCourse(course);
        setRegistrationError("");
        setMessage("");
        dialogRef.current.showModal();
    }

    async function confirmRegistration() {
        if (!selectedCourse) return;
        setIsSubmitting(true);
        setRegistrationError("");
        try {
            await register(selectedCourse.id);
            setMessage(`You are registered for ${selectedCourse.title}.`);
            dialogRef.current.close();
        } catch (err) {
            setRegistrationError(err.message || "Could not register. Please try again.");
        } finally {
            setIsSubmitting(false);
        }
    }

    function registrationAction(course) {
        if (isStudent) {
            const label = course.isRegistered
                ? "Registered"
                : course.availableSeats === 0
                    ? "Course full"
                    : "Register";
            return (
                <button
                    className="button"
                    type="button"
                    disabled={course.isRegistered || course.availableSeats === 0}
                    onClick={() => requestRegistration(course)}
                >
                    {label}
                    <span className="sr-only">: {course.title}</span>
                </button>
            );
        }
        return !token || token === "EXPIRED"
            ? <Link to="/authentication?mode=login">Log in to register</Link>
            : <span>Student registration only</span>;
    }

    return (
        <main className="dashboard">
            <h1>Course Catalog</h1>
            <h2>Browse, search, and filter through all available classes</h2>
            <p role="status" className="status-message">{message}</p>
            {isStudent && <p><Link to="/student">View my registered courses</Link></p>}
            {isLoading ? (
                <p role="status">Loading courses…</p>
            ) : error ? (
                <div>
                    <p role="alert" className="error-message">{error}</p>
                    <button className="button" onClick={retry}>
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
                                    <CourseCard
                                        key={course.id}
                                        course={course}
                                        action={registrationAction(course)}
                                    />
                                ))}
                            </div>
                        </section>
                    ) : (
                        <CourseTable courses={filteredCourses} renderAction={registrationAction} />
                    ) : (
                        <div className="empty-state">
                            <h2>No matching courses</h2>
                            <p>Try a different title or department filter.</p>
                        </div>
                    )}
                </>
            )}
            <RegistrationDialog
                dialogRef={dialogRef}
                course={selectedCourse}
                isSubmitting={isSubmitting}
                error={registrationError}
                onConfirm={confirmRegistration}
                onCancel={() => dialogRef.current.close()}
            />
        </main>
    );
}