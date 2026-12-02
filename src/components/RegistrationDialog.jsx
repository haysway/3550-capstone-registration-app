export default function RegistrationDialog({ dialogRef, course, isSubmitting, error, onConfirm, onCancel }) {
  return (
    <dialog ref={dialogRef} aria-labelledby="registration-title"
      onCancel={(event) => { if (isSubmitting) event.preventDefault() }}>
      <h2 id="registration-title">Confirm registration</h2>
      <h3>{course?.title}</h3>
      <p>{course?.code} · {course?.credits} credits</p>
      <p>Instructor: {course?.instructor}<br />Schedule: {course?.schedule}<br />Location: {course?.room}</p>
      <p>Your enrollment will be saved immediately after confirmation.</p>
      {error && <p role="alert" className="error-message">{error}</p>}
      <div className="dialog-actions">
        <button className="button" disabled={isSubmitting} onClick={onCancel}>Cancel</button>
        <button className="button" disabled={isSubmitting} onClick={onConfirm}>
          {isSubmitting ? 'Registering…' : 'Confirm registration'}
        </button>
      </div>
    </dialog>
  )
}
