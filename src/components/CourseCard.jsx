export default function CourseCard({ course, onRequestDrop, role, onEditCourse, onDeleteCourse}) {
  return (
    <article className="course-card">
      <div className="card-top">
        <span className="category">{course.category}</span>
        <span>{course.schedule}</span>
      </div>
      <h3>{course.title}</h3>
      <p className="course-meta">
        {course.code} · {course.room} · {course.credits} credits
      </p>
      <p className="description">
        {course.description}
      </p>
      {role === "Student" && (<>
        <div className="card-bottom">
          <span>{course.instructor}</span>
          <button type="button" className="button drop-button" onClick={() => onRequestDrop(course)}>
            Drop course
            <span className="sr-only">: {course.title}</span>
          </button>
        </div>
      </>)}
      {role === "Instructor" && (<>
        <div className="card-bottom">
          <p>Enrolled Students: {course.students.length}</p>
          <p>Seats: {course.occupiedSeats}/{course.seats}</p>
        <button type="button" className="button" onClick={() => onEditCourse(course)}>
            Edit Course
        </button>
        <button type="button" className="button drop-button" onClick={() => onDeleteCourse(course)}>
            Delete Course
        </button>

        </div>
      </>)}

    </article>
  )
}

