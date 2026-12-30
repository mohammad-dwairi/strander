use super::OpenNow;

/// What each window shows, the one that the person used last first.
#[derive(Debug, Default)]
pub(crate) struct OpenWindows(Vec<Window>);

#[derive(Debug)]
struct Window {
    label: String,
    /// Nothing until its page tells it.
    open: Option<OpenNow>,
    /// The last window of a Mac goes on out of sight when it is closed.
    is_hidden: bool,
}

impl OpenWindows {
    /// Takes what a window shows. It can change behind the one that the person is in, and stays there then.
    pub(crate) fn note(&mut self, label: &str, open: OpenNow) {
        self.window(label).open = Some(open);
    }

    /// The person went to a window.
    pub(crate) fn came_to_front(&mut self, label: &str) {
        self.window(label).is_hidden = false;
        self.0.sort_by_key(|window| window.label != label);
    }

    pub(crate) fn hid(&mut self, label: &str) {
        self.window(label).is_hidden = true;
    }

    /// The window is gone.
    pub(crate) fn forget(&mut self, label: &str) {
        self.0.retain(|window| window.label != label);
    }

    /// Forgets what the windows show, and not which one was used last.
    pub(crate) fn clear(&mut self) {
        for window in &mut self.0 {
            window.open = None;
        }
    }

    /// What the window shows that was used last. When that is not known yet, no other one stands for it.
    pub(crate) fn front(&self) -> Option<&OpenNow> {
        self.0.first().and_then(Window::seen)
    }

    /// What the other windows show.
    pub(crate) fn others(&self) -> impl Iterator<Item = &OpenNow> {
        self.0.iter().skip(1).filter_map(Window::seen)
    }

    fn window(&mut self, label: &str) -> &mut Window {
        let at = (self.0.iter().position(|window| window.label == label)).unwrap_or_else(|| {
            self.0.push(Window {
                label: label.to_owned(),
                open: None,
                is_hidden: false,
            });
            self.0.len() - 1
        });
        &mut self.0[at]
    }
}

impl Window {
    fn seen(&self) -> Option<&OpenNow> {
        self.open.as_ref().filter(|_| !self.is_hidden)
    }
}

#[cfg(test)]
mod tests {
    use strander_core::foundation::values::Id;

    use super::*;

    fn showing(id: Id) -> OpenNow {
        OpenNow {
            workspace_id: id,
            project_id: None,
            record_id: None,
            codebase_id: None,
            file: None,
            pull_request: None,
        }
    }

    fn seen(windows: &OpenWindows) -> (Option<Id>, Vec<Id>) {
        let others = windows.others().map(|open| open.workspace_id);
        let front = windows.front().map(|open| open.workspace_id);
        (front, others.collect())
    }

    #[test]
    fn should_go_by_the_window_that_was_used_last_and_not_by_the_one_that_changed_last() {
        let (one, two, three) = (Id::new(), Id::new(), Id::new());
        let mut windows = OpenWindows::default();
        windows.came_to_front("window-2");
        windows.came_to_front("main");
        windows.note("window-2", showing(two));
        assert_eq!(seen(&windows), (None, vec![two]), "main is not known yet");
        windows.note("main", showing(one));
        windows.note("window-2", showing(three));
        assert_eq!(seen(&windows), (Some(one), vec![three]));

        windows.came_to_front("window-2");
        assert_eq!(seen(&windows), (Some(three), vec![one]));
        windows.clear();
        windows.note("main", showing(one));
        windows.note("window-2", showing(two));
        assert_eq!(seen(&windows), (Some(two), vec![one]));
    }

    #[test]
    fn should_say_nothing_of_a_window_that_is_closed() {
        let (one, two) = (Id::new(), Id::new());
        let mut windows = OpenWindows::default();
        windows.note("main", showing(one));
        windows.note("window-2", showing(two));
        windows.forget("main");
        assert_eq!(seen(&windows), (Some(two), vec![]));

        windows.hid("window-2");
        windows.note("window-2", showing(one));
        assert_eq!(seen(&windows), (None, vec![]));
        windows.came_to_front("window-2");
        assert_eq!(seen(&windows), (Some(one), vec![]));
    }
}
