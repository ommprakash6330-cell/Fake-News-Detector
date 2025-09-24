import React, { useState, useEffect, useRef } from 'react';
import { Navbar, Container, Form, Button, Card, ProgressBar, Alert, Dropdown, Row, Col, Spinner, Modal, InputGroup } from 'react-bootstrap';
import Tesseract from 'tesseract.js';

function App() {
  const [text, setText] = useState('');
  const [url, setUrl] = useState('');
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]);
  const [popularNews, setPopularNews] = useState([]);
  const [loadingNews, setLoadingNews] = useState(false);
  const [user, setUser] = useState(null);
  const [showLogin, setShowLogin] = useState(true);
  const [tempName, setTempName] = useState('');
  const [tempPassword, setTempPassword] = useState('');
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [voices, setVoices] = useState([]);
  const [currentDateTime, setCurrentDateTime] = useState(new Date());
  const [fetchingUrl, setFetchingUrl] = useState(false);
  const [ocrLoading, setOcrLoading] = useState(false);
  const [ocrProgress, setOcrProgress] = useState(0);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [profile, setProfile] = useState({ name: '', gender: '', mobile: '', photo: '' });

  const fileInputRef = useRef(null);
  const apiKey = 'pub_7c3fa728cc674ca4823d09d252d50d45'; // User's API Key

  useEffect(() => {
    const storedProfile = localStorage.getItem('fnd_profile');
    if (storedProfile) {
      const parsedProfile = JSON.parse(storedProfile);
      setProfile(parsedProfile);
      setUser(parsedProfile.name);
      setShowLogin(false);
    }

    function populateVoices() {
      const availableVoices = window.speechSynthesis.getVoices();
      setVoices(availableVoices);
    }

    populateVoices();
    window.speechSynthesis.onvoiceschanged = populateVoices;

    const timer = setInterval(() => setCurrentDateTime(new Date()), 1000);

    return () => {
      if (window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
      clearInterval(timer);
    };
  }, []);

  const handleLogin = () => {
    if (tempName.trim() !== '' && tempPassword.trim() !== '') {
      const storedProfile = localStorage.getItem('fnd_profile');
      if (storedProfile) {
        const parsedProfile = JSON.parse(storedProfile);
        if (parsedProfile.name === tempName && parsedProfile.password === tempPassword) {
          setProfile(parsedProfile);
          setUser(parsedProfile.name);
          setShowLogin(false);
        } else {
          alert('Invalid credentials');
        }
      } else {
        const newProfile = { ...profile, name: tempName, password: tempPassword };
        localStorage.setItem('fnd_profile', JSON.stringify(newProfile));
        setProfile(newProfile);
        setUser(tempName);
        setShowLogin(false);
      }
    }
  };

  const handleSignOut = () => {
    localStorage.removeItem('fnd_profile');
    setUser(null);
    setProfile({ name: '', gender: '', mobile: '', photo: '' });
    setShowLogin(true);
    setHistory([]);
    setResult(null);
  };

  const handleProfileSave = () => {
    localStorage.setItem('fnd_profile', JSON.stringify(profile));
    setUser(profile.name);
    setShowProfileModal(false);
  };

  const handlePhotoUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setProfile({ ...profile, photo: reader.result });
      };
      reader.readAsDataURL(file);
    }
  };

  const handleImageUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setOcrLoading(true);
    setOcrProgress(0);

    const objectUrl = URL.createObjectURL(file); // Create object URL

    Tesseract.recognize(
      objectUrl, // Pass the object URL
      'eng',
      {
        logger: m => {
          if (m.status === 'recognizing text') {
            setOcrProgress(parseInt(m.progress * 100));
          }
        }
      }
    ).then(({ data: { text, confidence } }) => {
      const minOcrConfidence = 70; // Set your desired confidence threshold
      if (confidence < minOcrConfidence) {
        alert(`Could not find clear text in the image (Confidence: ${confidence.toFixed(2)}%). Please try a clearer image of a news article.`);
        setText('');
      } else {
        setText(text);
      }
      setOcrLoading(false);
    }).catch(err => {
      console.error(err);
      alert('Error during text recognition.');
      setOcrLoading(false);
    }).finally(() => {
      URL.revokeObjectURL(objectUrl); // Revoke URL in finally block
    });
  };

  const handleFetchUrl = () => {
    setFetchingUrl(true);
    fetch('http://127.0.0.1:5000/fetch-url', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ url }),
    })
    .then(res => res.json())
    .then(data => {
      if (data.error) {
        alert(`Error fetching URL: ${data.error}`);
        setText('');
      } else {
        setText(data.text);
      }
      setFetchingUrl(false);
    })
    .catch(error => {
      console.error('Error:', error);
      alert('An error occurred while fetching the URL.');
      setFetchingUrl(false);
    });
  };

  const handleAnalyze = () => {
    fetch('http://127.0.0.1:5000/analyze', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ text }),
    })
      .then((res) => res.json())
      .then((data) => {
        const newResult = { ...data, text };
        setResult(newResult);
        setHistory([newResult, ...history]);
      })
      .catch((error) => {
        console.error('Error:', error);
        const errorResult = {
            credibility: 'Error',
            score: null,
            summary: 'Could not analyze the text. Please check the backend server.',
            text: text
        };
        setResult(errorResult);
        setHistory([errorResult, ...history]);
      });
  };

  const handleListen = () => {
    if (!('speechSynthesis' in window)) {
      alert('Sorry, your browser does not support text-to-speech.');
      return;
    }

    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
    } else {
      const utterance = new SpeechSynthesisUtterance(text);
      
      const femaleIndianVoice = voices.find(voice => voice.lang === 'en-IN' && voice.name.includes('Female'));
      const femaleGoogleVoice = voices.find(voice => voice.name === 'Google US English');
      const anyFemaleEnglishVoice = voices.find(voice => voice.lang.startsWith('en-') && voice.name.includes('Female'));

      if (femaleIndianVoice) {
        utterance.voice = femaleIndianVoice;
      } else if (femaleGoogleVoice) {
        utterance.voice = femaleGoogleVoice;
      } else if (anyFemaleEnglishVoice) {
        utterance.voice = anyFemaleEnglishVoice;
      }

      utterance.onend = () => {
        setIsSpeaking(false);
      };
      window.speechSynthesis.speak(utterance);
      setIsSpeaking(true);
    }
  };

  const fetchPopularNews = () => {
    setLoadingNews(true);
    fetch(`https://newsdata.io/api/1/news?apikey=${apiKey}&country=us&language=en`)
      .then(res => res.json())
      .then(data => {
        setPopularNews(data.results || []);
        setLoadingNews(false);
      })
      .catch(error => {
        console.error("Error fetching popular news:", error);
        setLoadingNews(false);
      });
  };

  const getResultVariant = (credibility) => {
    if (!credibility) return 'light';
    if (credibility === 'Real') return 'success';
    if (credibility === 'Fake') return 'danger';
    return 'warning';
  };

  const getResultEmoji = (credibility) => {
    if (!credibility) return '';
    if (credibility === 'Real') return '✅';
    if (credibility === 'Fake') return '❌';
    return '⚠️';
  };

  const showHistoryResult = (historyItem) => {
    setResult(historyItem);
  };

  return (
    <>
      <Modal show={showLogin} onHide={() => {}} backdrop="static" keyboard={false} centered>
        <Modal.Header>
          <Modal.Title>Welcome to the Fake News Detector</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <p>Please enter your name and password to continue.</p>
          <Form.Control 
            type="text" 
            placeholder="Your Name"
            value={tempName}
            onChange={(e) => setTempName(e.target.value)}
            onKeyPress={(e) => e.key === 'Enter' && handleLogin()}
            className="mb-3"
          />
          <Form.Control 
            type="password" 
            placeholder="Your Password"
            value={tempPassword}
            onChange={(e) => setTempPassword(e.target.value)}
            onKeyPress={(e) => e.key === 'Enter' && handleLogin()}
          />
        </Modal.Body>
        <Modal.Footer>
          <Button variant="primary" onClick={handleLogin}>
            Sign In
          </Button>
        </Modal.Footer>
      </Modal>

      <Modal show={showProfileModal} onHide={() => setShowProfileModal(false)} centered>
        <Modal.Header closeButton>
          <Modal.Title>Profile</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Form>
            <Form.Group className="mb-3 text-center">
              <img src={profile.photo || 'https://via.placeholder.com/150'} alt="Profile" className="rounded-circle" width="150" height="150" />
              <Form.Control type="file" accept="image/*" onChange={handlePhotoUpload} className="mt-2" />
            </Form.Group>
            <Form.Group className="mb-3">
              <Form.Label>Name</Form.Label>
              <Form.Control
                type="text"
                value={profile.name}
                onChange={(e) => setProfile({ ...profile, name: e.target.value })}
              />
            </Form.Group>
            <Form.Group className="mb-3">
              <Form.Label>Gender</Form.Label>
              <Form.Select
                value={profile.gender}
                onChange={(e) => setProfile({ ...profile, gender: e.target.value })}
              >
                <option>Select Gender</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </Form.Select>
            </Form.Group>
            <Form.Group className="mb-3">
              <Form.Label>Mobile No</Form.Label>
              <Form.Control
                type="text"
                placeholder="Your mobile number"
                value={profile.mobile}
                onChange={(e) => setProfile({ ...profile, mobile: e.target.value })}
              />
            </Form.Group>
          </Form>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setShowProfileModal(false)}>
            Close
          </Button>
          <Button variant="primary" onClick={handleProfileSave}>
            Save Changes
          </Button>
        </Modal.Footer>
      </Modal>

      <div style={{background: 'linear-gradient(to bottom, #E0EAFC, #CFDEF3)', minHeight: '100vh', paddingBottom: '2rem', filter: showLogin ? 'blur(5px)' : 'none'}}>
        <Navbar bg="dark" variant="dark">
            <Container className="d-flex justify-content-between align-items-center">
                <div style={{flex: 1}}>
                    <Navbar.Text className="text-light">{currentDateTime.toLocaleString()}</Navbar.Text>
                </div>
                <div style={{flex: 1, textAlign: 'center'}}>
                    <Navbar.Brand href="#home" style={{fontSize: '1.75rem', color: '#00BFFF'}}>Fake News Detector</Navbar.Brand>
                </div>
                <div style={{flex: 1, display: 'flex', justifyContent: 'flex-end', alignItems: 'center'}}>
                    {user && (
                      <div style={{ display: 'flex', alignItems: 'center' }}>
                        <img src={profile.photo || 'https://via.placeholder.com/30'} alt="Profile" className="rounded-circle" width="30" height="30" style={{ marginRight: '10px' }} />
                        <Navbar.Text style={{ marginRight: '1rem' }}><span style={{ color: '#00BFFF' }}>Welcome, </span><span style={{ color: 'red' }}>{user}</span></Navbar.Text>
                      </div>
                    )}
                    <Dropdown>
                        <Dropdown.Toggle variant="dark" id="dropdown-basic">
                        &#x22EE;
                        </Dropdown.Toggle>

                        <Dropdown.Menu align="end">
                            <Dropdown.Header>History</Dropdown.Header>
                            {history.length > 0 ? (
                                history.map((item, index) => (
                                    <Dropdown.Item key={index} onClick={() => showHistoryResult(item)}>
                                        {getResultEmoji(item.credibility)} {item.text.substring(0, 20)}...
                                    </Dropdown.Item>
                                ))
                            ) : (
                                <Dropdown.Item disabled>No history yet</Dropdown.Item>
                            )}
                            {user && <Dropdown.Divider />}
                            {user && <Dropdown.Item onClick={() => setShowProfileModal(true)}>Profile</Dropdown.Item>}
                            {user && <Dropdown.Item onClick={handleSignOut}>Sign Out</Dropdown.Item>}
                        </Dropdown.Menu>
                    </Dropdown>
                </div>
            </Container>
        </Navbar>
        <Container className="mt-4">
          <Card className="p-4" style={{ backgroundColor: '#E6F7FF', border: '1px solid black' }}>
              <Form>
                <Form.Group className="mb-3">
                    <Form.Label>Analyze from URL</Form.Label>
                    <InputGroup>
                        <Form.Control
                            type="text"
                            placeholder="https://example.com/news-article"
                            value={url}
                            onChange={(e) => setUrl(e.target.value)}
                        />
                        <Button variant="success" onClick={handleFetchUrl} disabled={fetchingUrl || !url}>
                            {fetchingUrl ? <Spinner as="span" animation="border" size="sm" /> : 'Fetch Article'}
                        </Button>
                    </InputGroup>
                </Form.Group>
                <hr />
              <Form.Group className="mb-3" controlId="articleText">
                  <Form.Label><h3>Analyze a News Article</h3></Form.Label>
                  <Form.Control
                  as="textarea"
                  rows={5}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="Or paste the article text here"
                  />
              </Form.Group>
              {ocrLoading && 
                <Alert variant="info" className="mt-2">
                    <p className="mb-1">Recognizing text from image... <strong>{ocrProgress}%</strong></p>
                    <ProgressBar now={ocrProgress} animated />
                </Alert>
              }
              <div className="mt-3">
                <Button variant="primary" onClick={handleAnalyze} disabled={!text}>
                    Analyze
                </Button>
                <Button 
                    variant="info" 
                    as="a" 
                    href={`https://www.google.com/search?q=${encodeURIComponent(text)}`} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="ms-2"
                    disabled={!text}
                >
                    Deep Search
                </Button>
                <Button 
                    variant={isSpeaking ? 'success' : 'secondary'} 
                    onClick={handleListen}
                    className="ms-2"
                    disabled={!text}
                >
                    &#128266;
                </Button>
                <Button 
                    variant='warning'
                    onClick={() => fileInputRef.current.click()}
                    className="ms-2"
                >
                    &#128444;&#xFE0F;
                </Button>
                <input 
                    type="file" 
                    ref={fileInputRef} 
                    onChange={handleImageUpload} 
                    style={{ display: 'none' }} 
                    accept="image/*"
                />
              </div>
              </Form>
          </Card>

          {result && (
            <Alert variant={getResultVariant(result.credibility)} className="mt-4">
              <Alert.Heading>
                {getResultEmoji(result.credibility)} {result.credibility === 'Real' ? 'Correct News' : 'Wrong News'}
              </Alert.Heading>
              <p>
                <strong>Confidence:</strong>
              </p>
              <ProgressBar 
                now={result.score ? result.score * 100 : 0} 
                label={`${result.score ? (result.score * 100).toFixed(0) : 0}%`} 
                variant={getResultVariant(result.credibility)}
              />
              <hr />
              <p className="mb-0">
                <strong>Summary:</strong> {result.summary}
              </p>
            </Alert>
          )}

          <Card className="p-4 mt-4" style={{ backgroundColor: '#E6F7FF', border: '1px solid black' }}>
              <h3>Top Headlines</h3>
              <p>See what's currently trending in the news.</p>
              <Button variant="secondary" onClick={fetchPopularNews} disabled={loadingNews}>
                  {loadingNews ? <Spinner as="span" animation="border" size="sm" role="status" aria-hidden="true" /> : 'Load Top Headlines'}
              </Button>
              <Row xs={1} md={2} lg={3} className="g-4 mt-3">
                  {popularNews.map((article, index) => (
                      <Col key={index}>
                          <Card>
                              {article.image_url && <Card.Img variant="top" src={article.image_url} />}
                              <Card.Body>
                                  <Card.Title>{article.title}</Card.Title>
                                  <Card.Subtitle className="mb-2 text-muted">{article.source_id}</Card.Subtitle>
                                  <Card.Text>
                                      {article.description ? article.description.substring(0, 100) + '...' : ''}
                                  </Card.Text>
                                  <Button variant="primary" href={article.link} target="_blank" rel="noopener noreferrer">Read More</Button>
                              </Card.Body>
                          </Card>
                      </Col>
                  ))}
              </Row>
          </Card>
        </Container>
      </div>
    </>
  );
}

export default App;