import Input from "../ui/Input.jsx";
import Button from "../ui/Button.jsx";

export default function SignupForm({ onSubmit, error }) {
  return (
    <form className="chartCard" onSubmit={onSubmit}>
      <div className="fieldRow">
        {error ? (
          <div className="banner" role="alert">
            <span className="x" aria-hidden="true">
              x
            </span>
            {error}
          </div>
        ) : null}
        <Input name="username" placeholder="Choose username" autoComplete="username" />
        <Input name="password" placeholder="Create password" type="password" autoComplete="new-password" leftIcon="lock" />
        <Input name="confirm" placeholder="Confirm password" type="password" autoComplete="new-password" leftIcon="lock" />
        <Button type="submit">Create Account</Button>
      </div>
    </form>
  );
}

