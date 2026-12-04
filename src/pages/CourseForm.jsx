import { useNavigate, useParams, useOutletContext } from "react-router-dom";
import { DATABASE_URL } from "../utils/firebase";
import { useState, useEffect } from "react";
import styles from "./CourseForm.module.css"
import useHttp from "../hooks/useHttp";

export default function InstructorForm() {
    const navigate = useNavigate();
    const { courseId } = useParams();
    const {
        onViewStudents,
        courses,
        students,
        showStudents,
        setShowStudents,
        onRemoveStudent,
        dashboardError,
        isDashboardLoading,
    } = useOutletContext();
    const course = courses.find(course => course.id === courseId);
    const isEditing = !!courseId;

    //useHTTP hook
    const { isLoading, error, sendRequest } = useHttp();

    // Class Information
    const userId = localStorage.getItem("userId");
    const [title, setTitle] = useState("");
    const [department, setDepartment] = useState("");
    const [number, setNumber] = useState("");
    const [days, setDays] = useState([]);
    const [startTime, setStartTime] = useState("");
    const [endTime, setEndTime] = useState("");
    const [description, setDescription] = useState("");
    const [location, setLocation] = useState("");
    const [seats, setSeats] = useState("");
    const [credits, setCredits] = useState("");
    const [enrolledStudentCount, setEnrolledStudentCount] = useState(0);
    const [seatError, setSeatError] = useState("");

    // Use Instructor Name
    const [instructor, setInstructor] = useState("");

    // Fetch instructor information
    useEffect(() => {
        async function fetchInstructor() {
            const token = localStorage.getItem("token");

            await sendRequest(`${DATABASE_URL}/users/${userId}.json?auth=${token}`, {},
                (userData) => { setInstructor(`${userData.firstName} ${userData.lastName}`) }
            );
        }

        fetchInstructor();
    }, [sendRequest, userId]);

    // Fetch existing course when editing
    useEffect(() => {
        if (!courseId) 
            return;

        async function fetchCourse() {
            const token = localStorage.getItem("token");

            await sendRequest(
                `${DATABASE_URL}/courses/${courseId}.json?auth=${token}`,
                {},
                (courseData) => {
                    if (!courseData) {
                        navigate("/instructor");
                        return;
                    }

                    // Make sure this instructor owns the course
                    if (courseData.instructorID !== userId) {
                        navigate("/instructor");
                        return;
                    }

                    // Make sure instructor can't set class size smaller than current students
                    setEnrolledStudentCount(Number(courseData.occupiedSeats) || 0);

                    setTitle(courseData.title || "");
                    setDepartment(courseData.department || "");
                    setNumber(courseData.number || "");
                    setDays(courseData.days || []);
                    setStartTime(courseData.startTime || "");
                    setEndTime(courseData.endTime || "");
                    setLocation(courseData.location || "");
                    setSeats(String(courseData.seats ?? ""));
                    setCredits(String(courseData.credits ?? ""));
                    setDescription(courseData.description || "");
                }
            );
        }

        fetchCourse();
    }, [courseId, sendRequest, userId, navigate]);

    // Hide student list when jumping to creating new class
    useEffect(() => {
        setShowStudents(false);
    }, [courseId, setShowStudents]);

    // Update days
    function handleDayChange(day) {
        setDays((currentDays) =>
            currentDays.includes(day) ? currentDays.filter((d) => d !== day) // remove existing day
                : [...currentDays, day] // add new day
        );
    }

    // Handles the form submission
    async function handleSubmit(e) {
        e.preventDefault();

        const token = localStorage.getItem("token");

        const courseData = {
            instructorID: userId,
            title,
            department,
            number,
            days,
            startTime,
            endTime,
            instructor,
            location,
            seats: Number(seats),
            credits: Number(credits),
            description,
        };

        if (!isEditing) {
            courseData.occupiedSeats = 0;
            courseData.students = [];
        }

        const url = isEditing
            ? `${DATABASE_URL}/courses/${courseId}.json?auth=${token}` // PATCH
            : `${DATABASE_URL}/courses.json?auth=${token}`; // POST

        await sendRequest(
            url,
            {
                method: isEditing ? "PATCH" : "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: courseData,
            },
            () => {
                setShowStudents(false);
                navigate("/instructor");
            }
        );
    }

    // Form
    return (
        <form onSubmit={handleSubmit} className={styles.formContainer}>

            <h2>{isEditing ? "[ Edit Course ]" : "[ Add New Course ]"}</h2>

            <p> {isEditing ? "[ Update the details of your existing course ]" 
                : "[ Fill out the details below to publish a new course to the catalog ]"}
            </p>

            {error && <p className="error">{error}</p>}

            <div className={styles.formControl}>
                <div className={styles.formGrid}>

                    <div className={`${styles.formField} ${styles.titleInput}`}>
                        <label htmlFor="Title">[Course Title]</label>
                        <input
                            id="Title"
                            type="text"
                            placeholder="Intro to ..."
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            required
                        />
                    </div>

                    <div className={styles.formField}>
                        <label htmlFor="Department">[Department]</label>
                        <input
                            id="Department"
                            type="text"
                            placeholder="CS/MATH/ENGL/ENG"
                            value={department}
                            onChange={(e) => setDepartment(e.target.value.toUpperCase())}
                            required
                        />
                    </div>

                    <div className={styles.formField}>
                        <label htmlFor="Number">[Course Number]</label>
                        <input
                            id="Number"
                            type="number"
                            placeholder="2420/3230/1010"
                            value={number}
                            onChange={(e) => setNumber(e.target.value)}
                            required
                        />
                    </div>

                    <div className={styles.formField}>
                        <label htmlFor="StartTime">[Start Time]</label>
                        <input
                            id="StartTime"
                            type="time"
                            value={startTime}
                            onChange={(e) => setStartTime(e.target.value)}
                            required
                        />
                    </div>

                    <div className={styles.formField}>
                        <label htmlFor="EndTime">[End Time]</label>
                        <input
                            id="EndTime"
                            type="time"
                            value={endTime}
                            onChange={(e) => setEndTime(e.target.value)}
                            required
                        />
                    </div>

                    <div className={styles.formField}>
                        <label htmlFor="Location">[Location]</label>
                        <input
                            id="Location"
                            type="text"
                            placeholder="Norda R304"
                            value={location}
                            onChange={(e) => setLocation(e.target.value)}
                            required
                        />
                    </div>

                    <div className={styles.formField}>
                        <label htmlFor="Seats">[Available Seats]</label>
                        <input
                            id="Seats"
                            type="number"
                            min= {isEditing ? enrolledStudentCount : 1}
                            placeholder="1-300"
                            value={seats}
                            onChange={(e) => {
                                setSeats(e.target.value);
                                setSeatError("");}
                            }
                            required
                        />
                        {seatError && <p className="error">{seatError}</p>}
                    </div>

                    <div className={styles.formField}>
                        <label htmlFor="Credits">[Credits]</label>
                        <input
                            id="Credits"
                            type="number"
                            min="1"
                            placeholder="0-4"
                            value={credits}
                            onChange={(e) => setCredits(e.target.value)}
                            required
                        />
                    </div>
                </div>

                <div className={styles.formField}>
                    <label>[Days]</label>
                    <div className={styles.daysContainer} >
                        {[
                            { value: "M", label: "Monday" },
                            { value: "T", label: "Tuesday" },
                            { value: "W", label: "Wednesday" },
                            { value: "TH", label: "Thursday" },
                            { value: "F", label: "Friday" },
                        ].map((day) => (
                            <label key={day.value}>
                                <input
                                    id={day.value}
                                    type="checkbox"
                                    checked={days.includes(day.value)}
                                    onChange={() => handleDayChange(day.value)}
                                />
                                {day.label}
                            </label>
                        ))}
                    </div>
                </div>

                <div className={styles.formField}>
                    <label htmlFor="Description">[Description]</label>
                    <textarea
                        id="Description"
                        placeholder="Provide a detailed description of the course syllabus..."
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        rows="5"
                        required
                    />
                </div>

                <input
                    type="hidden"
                    name="instructor"
                    value={instructor}
                />

                <div className={styles.buttonContainer}>
                    {isEditing && (
                        <button
                            type="button"
                            className="button"
                            disabled={!course || isDashboardLoading}
                            onClick={() => onViewStudents(course)}
                        >
                            View Students
                        </button>
                    )}
                    <button type="button" className={styles.cancelButton} onClick={() => { setShowStudents(false); navigate("/instructor"); }}>
                        Cancel
                    </button>
                    <button type="submit" className={styles.publishButton} disabled={isLoading}>
                        {isLoading ? (isEditing ? "Saving Changes..." : "Publishing Course...")
                        : (isEditing ? "Save Changes" : "Publish Course")}
                    </button>
                </div>

                {dashboardError && <p role="alert" className={styles.error}>{dashboardError}</p>}

                {showStudents && (
                    <div className={styles.studentsContainer}>
                        <div className={styles.studentsHeader}>
                            <h3>Enrolled Students</h3>
                            <span className={styles.studentCount}>{students.length}</span>
                        </div>

                        {students.length === 0 ? (
                            <p className={styles.noStudents}>
                                No students are currently enrolled.
                            </p>
                        ) : (
                            <ul className={styles.studentsList}>
                                {students.map(student => (
                                    <li key={student.id} className={styles.studentItem}>
                                        {student.firstName} {student.lastName}
                                        <button type="button" className="button drop-button" onClick={() => onRemoveStudent(student.id, courseId)}>
                                            Remove Student
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>
                )}


            </div>
        </form>
    );
}