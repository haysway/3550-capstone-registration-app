import styles from "./CourseTable.module.css";

export default function CourseTable({ courses, renderAction }) {
    return (
        <div className={styles.tableWrapper}>
            <table className={styles.courseTable}>
                <caption className="sr-only">Available courses</caption>
                <thead>
                    <tr>
                        <th scope="col">Course</th>
                        <th scope="col">Department</th>
                        <th scope="col">Instructor</th>
                        <th scope="col">Schedule</th>
                        <th scope="col">Location</th>
                        <th scope="col">Credits</th>
                        <th scope="col">Seats available</th>
                        <th scope="col">Registration</th>
                    </tr>
                </thead>
                <tbody>
                    {courses.map((course) => (
                        <tr key={course.id}>
                            <th scope="row">
                                {course.title}
                                <span className={styles.courseCode}>{course.code}</span>
                            </th>
                            <td>{course.department || "—"}</td>
                            <td>{course.instructor || "—"}</td>
                            <td>{course.schedule || "—"}</td>
                            <td>{course.location || "—"}</td>
                            <td>{course.credits}</td>
                            <td>{course.availableSeats}</td>
                            <td>{renderAction(course)}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}
