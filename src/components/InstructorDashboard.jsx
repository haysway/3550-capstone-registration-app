
import { useEffect, useState } from "react";
import { Outlet, useLocation, Link, useNavigate } from "react-router-dom";
import CourseCard from "../components/CourseCard";
import { DATABASE_URL } from "../utils/firebase";
import useHttp from "../hooks/useHttp";
import { getEnrolledStudentIds } from "../services/studentCourses.js";

const dayOrder = ["M", "T", "W", "TH", "F"];
const dayNames = { M: "Mon", T: "Tue", W: "Wed", TH: "Thu", F: "Fri" };

export default function InstructorDashboard() {

    // Get Instructor Information
    const token = localStorage.getItem("token");
    const instructorId = localStorage.getItem("userId");
    const role = localStorage.getItem("role");

    // Stores Instructors Courses
    const [courses, setCourses] = useState([]);
    // Stores Students in Course
    const [students, setStudents] = useState([]);
    // Toggle to show students in Edit Course Form
    const [showStudents, setShowStudents] = useState(false);
    // Stores the student to be removed from course
    const [studentToRemove, setStudentToRemove] = useState(null);
    // Stores the course to be removed
    const [classToRemove, setClassToRemove] = useState(null);
    const [reloadKey, setReloadKey] = useState(0);

    const navigate = useNavigate();
    const location = useLocation();

    // Stores if the Instructor is using the Course Form
    const isEditing = location.pathname.startsWith("/instructor/edit") || location.pathname === "/instructor/new";

    // Use hook to handle database calls
    const { sendRequest, isLoading, error } = useHttp();

    function onEditCourse(course) {
        navigate(`/instructor/edit/${course.id}`);
    }

    // Remove a student from the course
    function onRemoveStudent(studentId, courseId) {
        setStudentToRemove({ studentId, courseId });
    }

    async function confirmRemoveStudent() {
        if (!studentToRemove) return;
        const { studentId, courseId } = studentToRemove;

        const course = courses.find(c => c.id === courseId);
        if (!course) return;
        const currentStudents = course.students || [];
        const updatedStudents = currentStudents.filter(id => id !== studentId);
        const currentOccupiedSeats = Math.max(Number(course.occupiedSeats) || 0, currentStudents.length);
        const updatedOccupiedSeats = updatedStudents.length < currentStudents.length
            ? Math.max(updatedStudents.length, currentOccupiedSeats - 1)
            : currentOccupiedSeats;

        await sendRequest(`${DATABASE_URL}/courses/${courseId}.json?auth=${token}`,
            {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: { students: updatedStudents, occupiedSeats: updatedOccupiedSeats }
            },
            () => {
                setStudents(prev => prev.filter(student => student.id !== studentId));
                setCourses(prev => prev.map(course => course.id === courseId
                    ? { ...course, students: updatedStudents, occupiedSeats: updatedOccupiedSeats }
                    : course));
                setStudentToRemove(null);
            });
    }

    // Show students in course
    async function onViewStudents(course) {
        if (!course) return;

        // If already showing students, close the list
        if (showStudents) {
            setShowStudents(false);
            return;
        }

        await sendRequest(
            `${DATABASE_URL}/users.json?auth=${token}`,
            {},
            (data) => {
                const loadedStudents = course.students.map(studentId => {
                        const student = data?.[studentId];

                        if (!student)
                            return null;

                        return {
                            id: studentId,
                            firstName: student.firstName,
                            lastName: student.lastName
                        };
                    }).filter(Boolean);

                setStudents(loadedStudents);
                setShowStudents(true);
            }
        );
    }

    // Delete Course
    function onDeleteCourse(course) {
        setClassToRemove(course);
    }

    async function confirmDeleteCourse() {
        await sendRequest(
            `${DATABASE_URL}/courses/${classToRemove.id}.json?auth=${token}`,
            {
                method: "DELETE"
            },
            () => {
                setCourses(prev => prev.filter(course => course.id !== classToRemove.id));
                setClassToRemove(null);
            }
        );
    }

    // Get courses that instructor published
    useEffect(() => {
        async function fetchCourses() {
            await sendRequest(
                `${DATABASE_URL}/courses.json?auth=${token}`,
                {},
                (data) => {
                    // Convert Firebase data into an array
                    const loadedCourses = Object.entries(data || {})
                        .filter(([, course]) => course && typeof course === "object")
                        .map(([id, course]) => ({
                            id,
                            ...course
                        }));

                    // Filter courses belonging to this instructor
                    const filteredCourses = loadedCourses.filter(course => course.instructorID === instructorId);

                    // Transform course properties into CourseCard format, Copied from studentCourses.js which used AI
                    const formattedCourses = filteredCourses.map(course => ({
                        ...course,
                        category: course.department || "Course",
                        code: [course.department, course.number]
                            .filter(Boolean)
                            .join("-"),
                        room: course.location || "Not assigned",
                        schedule: `${(course.days || [])
                            .sort((a, b) => dayOrder.indexOf(a) - dayOrder.indexOf(b))
                            .map(day => dayNames[day] || day)
                            .join("/")} ${course.startTime || ""}–${course.endTime || ""}`.trim(),
                        credits: Number(course.credits) || 0,
                        students: getEnrolledStudentIds(course.students)
                    }));

                    setCourses(formattedCourses);
                }
            );
        }

        if (instructorId && token)
            fetchCourses();

    }, [instructorId, token, sendRequest, location.pathname, reloadKey]);

    return (
        <main className="dashboard">
            <header>
                <h1>[ Instructor Dashboard ]</h1>
                <p>Browse, search, and manage your published classes</p>
            </header>

            <Outlet context={{
                onViewStudents,
                courses,
                students,
                showStudents,
                setShowStudents,
                onRemoveStudent,
                dashboardError: error,
                isDashboardLoading: isLoading,
            }} />

            {classToRemove && (
                <div className="modal-overlay">
                    <div className="confirm-modal" role="alertdialog" aria-modal="true" aria-labelledby="delete-course-title">
                        <h2 id="delete-course-title">Delete Course?</h2>
                        <p>Are you sure you want to delete {classToRemove.title}?</p>
                        {error && <p role="alert" className="error-message">{error}</p>}

                        <button className="button" disabled={isLoading} onClick={() => setClassToRemove(null)}>
                            Cancel
                        </button>

                        <button className="button drop-button" disabled={isLoading} onClick={confirmDeleteCourse}>
                            Delete
                        </button>
                    </div>
                </div>
            )}

            {studentToRemove && (
                <div className="modal-overlay">
                    <div className="confirm-modal" role="alertdialog" aria-modal="true" aria-labelledby="remove-student-title">
                        <h2 id="remove-student-title">Remove Student?</h2>
                        <p>Are you sure you want to remove this student from the course?</p>
                        {error && <p role="alert" className="error-message">{error}</p>}

                        <button className="button" disabled={isLoading} onClick={() => setStudentToRemove(null)}>
                            Cancel
                        </button>

                        <button className="button drop-button" disabled={isLoading} onClick={confirmRemoveStudent}>
                            Remove
                        </button>
                    </div>
                </div>
            )}

            {!isEditing && (
                <section>

                    <Link className="button" to="/instructor/new">
                        Add Course
                    </Link>

                    <h2>My Courses</h2>
                    {isLoading ? (
                        <p role="status">Loading courses...</p>
                    ) : error ? (
                        <div>
                            <p role="alert" className="error-message">{error}</p>
                            <button className="button" onClick={() => setReloadKey(key => key + 1)}>
                                Try again
                            </button>
                        </div>
                    ) : courses.length === 0 ? (
                        <p>You haven't published any courses yet.</p>
                    ) : (
                        <div className="course-grid">
                            {courses.map(course => (
                                <CourseCard
                                    key={course.id}
                                    course={course}
                                    role={role}
                                    onEditCourse={() => onEditCourse(course)}
                                    onDeleteCourse={() => onDeleteCourse(course)}
                                />
                            ))}
                        </div>
                    )}
                </section>
            )}
        </main>
    );
}
