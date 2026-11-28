import { useState } from "react";
import { Badge } from "../../../components/Badge";
import { time } from "../format";
import { useProject, useRediscover } from "../hooks";

const FOUND_BY = { process: "from the running process", remembered: "remembered", search: "found by folder name" } as const;

export function ProjectSection({ app }: { readonly app: string }) {
  const { data, error, isLoading } = useProject(app);
  const rediscover = useRediscover(app);
  const [copied, setCopied] = useState(false);
  const copy = (text: string) => void navigator.clipboard.writeText(text).then(() => setCopied(true));
  return (
    <div className="detail">
      <h3>Project</h3>
      {isLoading && <p className="muted">Looking for the project folder...</p>}
      {error && <p className="error">{error.message}</p>}
      {data && data.path === null && <p className="muted">No project folder found for {app}. Folders under the project roots are matched by name.</p>}
      {data && data.path !== null && (
        <dl className="kv">
          <dt>Path</dt>
          <dd className="mono">
            {data.path} {data.foundBy && <span className="muted">({FOUND_BY[data.foundBy]})</span>}
          </dd>
          {data.description && (
            <>
              <dt>About</dt>
              <dd>{data.description}</dd>
            </>
          )}
          <dt>Stack</dt>
          <dd className="source-cell">{data.stack.length === 0 ? <span className="muted">not detected</span> : data.stack.map((s) => <Badge key={s} text={s} tone="accent" />)}</dd>
          <dt>Repository</dt>
          <dd>
            {data.repo === null ? (
              <span className="muted">not a git repository</span>
            ) : data.repo.url ? (
              <a href={data.repo.url} target="_blank" rel="noreferrer">
                {data.repo.url}
              </a>
            ) : (
              <span className="mono">{data.repo.root}</span>
            )}
          </dd>
          {data.repo?.branch && (
            <>
              <dt>Branch</dt>
              <dd className="mono">{data.repo.branch}</dd>
            </>
          )}
          {data.repo?.commit && (
            <>
              <dt>Last commit</dt>
              <dd>
                <span className="mono">{data.repo.commit.hash}</span> {data.repo.commit.subject} <span className="muted">{time(data.repo.commit.date)}</span>
              </dd>
            </>
          )}
          {data.scripts.length > 0 && (
            <>
              <dt>Scripts</dt>
              <dd className="mono">{data.scripts.join(", ")}</dd>
            </>
          )}
          <dt>Ports</dt>
          <dd className="mono">{data.ports.join(", ") || "-"}</dd>
        </dl>
      )}
      <div className="detail-row">
        {data?.path && (
          <button type="button" className="btn btn-sm" onClick={() => copy(data.path ?? "")}>
            Copy path
          </button>
        )}
        <button type="button" className="btn btn-sm" onClick={() => rediscover.mutate()} disabled={rediscover.isPending}>
          {rediscover.isPending ? "Discovering..." : "Rediscover"}
        </button>
        {copied && <span className="muted">Copied</span>}
      </div>
      {rediscover.error && <p className="error">{rediscover.error.message}</p>}
    </div>
  );
}
