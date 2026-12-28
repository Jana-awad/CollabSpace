import { useEffect, useRef, useState, type FormEvent } from "react";
import { NavLink, useParams } from "react-router-dom";
import { Send, RefreshCw } from "lucide-react";
import { chatApi } from "../../api/collaboration";
import { useAuth } from "../../context/AuthContext";
import { useQuery } from "../../hooks/useQuery";
import { useAction } from "../../hooks/useAction";
import {
  Avatar,
  Button,
  Empty,
  Heading,
  Notice,
  QueryView,
  Submit,
} from "../../components/common/UI";
import { dateTime, fullName } from "../../utils/format";
import type { Conversation } from "../../types";
function Thread({
  conversation,
  refreshList,
}: {
  conversation: Conversation;
  refreshList: () => void;
}) {
  const { user } = useAuth(),
    [content, setContent] = useState(""),
    a = useAction(),
    scroll = useRef<HTMLDivElement>(null),
    q = useQuery(
      "messages-" + conversation.id,
      (s) => chatApi.messages(conversation.id, s),
      true,
      15000,
    );
  const lastId = q.data?.at(-1)?.id;
  useEffect(() => {
    if (q.data) {
      if (scroll.current)
        scroll.current.scrollTop = scroll.current.scrollHeight;
      if (q.data.some((m) => m.sender_id !== user?.id && !m.is_read))
        void chatApi
          .read(conversation.id)
          .then(refreshList)
          .catch(() => {});
    }
  }, [lastId, conversation.id, user?.id]);
  const other =
    user?.id === conversation.client_id
      ? conversation.freelancer
      : conversation.client;
  async function submit(e: FormEvent) {
    e.preventDefault();
    const text = content.trim();
    if (!text) return;
    const m = await a.run(() => chatApi.send(conversation.id, text));
    if (m) {
      setContent((current) => (current.trim() === text ? "" : current));
      q.refresh();
      refreshList();
    }
  }
  return (
    <section className="project thread">
      <header className="spread">
        <div className="person">
          <Avatar user={other} />
          <div>
            <h3>{fullName(other)}</h3>
            <p>
              {conversation.project?.title ||
                `Project #${conversation.project_id}`}
            </p>
          </div>
        </div>
        <Button
          variant="outline"
          onClick={() => {
            q.refresh();
            refreshList();
          }}
        >
          <RefreshCw size={16} /> Refresh
        </Button>
      </header>
      <div
        className="thread-scroll"
        ref={scroll}
        tabIndex={0}
        role="log"
        aria-live="polite"
        aria-label="Message history"
      >
        <QueryView query={q}>
          {(messages) =>
            messages.length ? (
              <div className="messages">
                {messages.map((m) => (
                  <div
                    className={
                      "bubble " + (m.sender_id === user?.id ? "mine" : "")
                    }
                    key={m.id}
                  >
                    <p className="preserve">{m.content}</p>
                    <small>
                      {dateTime(m.sent_at)}
                      {m.sender_id === user?.id && m.is_read ? " · Read" : ""}
                    </small>
                  </div>
                ))}
              </div>
            ) : (
              <Empty
                title="Start the conversation"
                description="Send a message to your collaborator."
              />
            )
          }
        </QueryView>
      </div>
      <form className="composer" onSubmit={submit}>
        <label className="sr-only" htmlFor="message">
          Message
        </label>
        <textarea
          id="message"
          rows={2}
          required
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Write a message…"
        />
        <Submit busy={a.busy}>
          <Send size={18} /> Send
        </Submit>
      </form>
      <Notice error={a.error} />
      <small>Messages refresh every 15 seconds.</small>
    </section>
  );
}
export default function Messages() {
  const [search, setSearch] = useState("");
  const { role, id } = useParams(),
    active = role === "client" ? "client" : "freelancer",
    { user } = useAuth(),
    q = useQuery(
      "conversations-" + active,
      (s) => chatApi.list(active, s),
      true,
      15000,
    );
  return (
    <>
      <Heading
        title="Messages"
        description="Connect with your project collaborators."
      />
      <QueryView query={q}>
        {(items) => {
          const selected = items.find((c) => c.id === Number(id));
          return items.length ? (
            <div className="chat-layout">
              <section className="project inbox">
                <h3>Conversations</h3>
                <input
                  type="search"
                  aria-label="Search conversations"
                  placeholder="Search conversations"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
                {items
                  .filter((c) =>
                    [
                      c.project?.title,
                      fullName(
                        user?.id === c.client_id ? c.freelancer : c.client,
                      ),
                    ]
                      .join(" ")
                      .toLowerCase()
                      .includes(search.trim().toLowerCase()),
                  )
                  .map((c) => {
                    const other =
                      user?.id === c.client_id ? c.freelancer : c.client;
                    return (
                      <NavLink
                        className={({ isActive }) =>
                          "conversation " + (isActive ? "selected" : "")
                        }
                        key={c.id}
                        to={`/${active}/messages/${c.id}`}
                      >
                        <Avatar user={other} />
                        <div>
                          <strong>{fullName(other)}</strong>
                          <p>
                            {c.project?.title || `Project #${c.project_id}`}
                          </p>
                          {c.last_message && (
                            <small className="clamp">
                              {c.last_message.content}
                            </small>
                          )}
                        </div>
                        {!!c.unread_count && (
                          <span className="unread">{c.unread_count}</span>
                        )}
                      </NavLink>
                    );
                  })}
                <p className="no-conversations">No matching conversations.</p>
              </section>
              {selected ? (
                <Thread
                  key={selected.id}
                  conversation={selected}
                  refreshList={q.refresh}
                />
              ) : (
                <Empty
                  title={
                    id ? "Conversation not available" : "Select a conversation"
                  }
                  description={
                    id
                      ? "You are not a participant or the conversation no longer exists."
                      : "Choose a conversation to view messages."
                  }
                />
              )}
            </div>
          ) : (
            <Empty
              title="No conversations yet"
              description="Chat becomes available through a proposal or assigned project."
            />
          );
        }}
      </QueryView>
    </>
  );
}
