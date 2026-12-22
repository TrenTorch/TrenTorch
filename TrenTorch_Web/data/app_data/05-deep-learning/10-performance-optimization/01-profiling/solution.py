def self_times(events):
    order = sorted(range(len(events)), key=lambda i: (events[i][1], -events[i][2], i))
    result = [events[i][2] - events[i][1] for i in range(len(events))]
    stack = []
    for i in order:
        _, start, end = events[i]
        while stack and events[stack[-1]][2] <= start and not (
            events[stack[-1]][1] == events[stack[-1]][2] == start == end
        ):
            stack.pop()
        if stack:
            result[stack[-1]] -= end - start
        stack.append(i)
    return result


def by_name(events):
    totals = {}
    for (name, _, _), t in zip(events, self_times(events)):
        totals[name] = totals.get(name, 0) + t
    return totals


def solve(events, k):
    items = sorted(by_name(events).items(), key=lambda kv: (-kv[1], kv[0]))
    return items[:k]
