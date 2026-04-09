import Input from "../ui/Input.jsx";
import Button from "../ui/Button.jsx";

export default function LoginForm({ onSubmit, error }) {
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
        <Input name="username" placeholder="Username" autoComplete="username" />
        <Input name="password" placeholder="********" type="password" autoComplete="current-password" leftIcon="lock" />
        <Button type="submit">Sign In</Button>
      </div>
    </form>
  );
}

